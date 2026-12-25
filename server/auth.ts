/**
 * 认证、会话签名与防暴力破解模块
 * - 未设置 NAV_PASSWORD 时自动生成随机强密码并持久化，杜绝弱默认密码风险
 * - 未设置 COOKIE_SECRET 时自动生成并持久化随机签名密钥
 * - 内置基于客户端 IP 的登录失败限流保护
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Context } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { getDataDir, shouldTrustProxy } from './config.js';

const COOKIE_NAME = 'ticknav_auth_token';
const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 天

const MAX_LOGIN_ATTEMPTS = 5;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 分钟
const MAX_TRACKED_IPS = 1000;

interface LoginAttemptRecord {
  count: number;
  resetAt: number;
}

const loginAttempts = new Map<string, LoginAttemptRecord>();
let cachedGeneratedPassword: { dir: string; value: string } | null = null;
let cachedGeneratedSecret: { dir: string; value: string } | null = null;

/**
 * 读取或生成持久化随机值，并限制文件权限为仅当前用户可读写
 */
function readOrGenerateSecretFile(filename: string, bytes: number, encoding: 'hex' | 'base64url'): {
  value: string;
  created: boolean;
  filePath: string;
} {
  const dataDir = getDataDir();
  fs.mkdirSync(dataDir, { recursive: true });
  const filePath = path.join(dataDir, filename);

  if (fs.existsSync(filePath)) {
    const existing = fs.readFileSync(filePath, 'utf-8').trim();
    if (existing) return { value: existing, created: false, filePath };
  }

  const generated = crypto.randomBytes(bytes).toString(encoding);
  fs.writeFileSync(filePath, `${generated}\n`, { encoding: 'utf-8', mode: 0o600 });
  return { value: generated, created: true, filePath };
}

/**
 * 启动时初始化鉴权凭证，若未配置 NAV_PASSWORD 则打印自动生成的初始密码
 */
export function ensureAuthCredentials(): void {
  getPassword();
  getSecret();
}

export function getPassword(): string {
  const fromEnv = process.env.NAV_PASSWORD?.trim();
  if (fromEnv) return fromEnv;

  const dataDir = getDataDir();
  if (cachedGeneratedPassword && cachedGeneratedPassword.dir === dataDir) {
    return cachedGeneratedPassword.value;
  }

  const res = readOrGenerateSecretFile('.generated-password', 12, 'base64url');
  cachedGeneratedPassword = { dir: dataDir, value: res.value };

  if (res.created) {
    console.log(
      `[ticknav] NAV_PASSWORD is not set. Generated initial password: ${res.value} (saved in ${res.filePath})`
    );
  }
  return res.value;
}

function getSecret(): string {
  const fromEnv = process.env.COOKIE_SECRET?.trim();
  if (fromEnv) return fromEnv;

  const dataDir = getDataDir();
  if (cachedGeneratedSecret && cachedGeneratedSecret.dir === dataDir) {
    return cachedGeneratedSecret.value;
  }

  const res = readOrGenerateSecretFile('.cookie-secret', 32, 'hex');
  cachedGeneratedSecret = { dir: dataDir, value: res.value };
  return res.value;
}

function signToken(exp: number): string {
  const payload = String(exp);
  const sig = crypto.createHmac('sha256', getSecret()).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const exp = Number(payload);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;

  const expected = crypto.createHmac('sha256', getSecret()).update(payload).digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export function verifyPassword(input: string): boolean {
  const expected = getPassword();
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export function isAuthenticated(c: Context): boolean {
  const token = getCookie(c, COOKIE_NAME);
  if (!token) return false;
  return verifyToken(token);
}

function isHttpsRequest(c: Context): boolean {
  const forwardedProto = shouldTrustProxy()
    ? c.req.header('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase()
    : undefined;
  return forwardedProto === 'https' || c.req.url.startsWith('https://');
}

export function setAuthCookie(c: Context): void {
  const exp = Date.now() + SESSION_MAX_AGE * 1000;
  const token = signToken(exp);
  setCookie(c, COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: isHttpsRequest(c),
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
}

export function clearAuthCookie(c: Context): void {
  deleteCookie(c, COOKIE_NAME, {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure: isHttpsRequest(c),
  });
}

/**
 * 提取请求客户端标识，用于登录限流
 */
export function getClientIp(c: Context): string {
  if (shouldTrustProxy()) {
    const xff = c.req.header('x-forwarded-for');
    if (xff) {
      const first = xff.split(',')[0]?.trim();
      if (first) return first;
    }
    const realIp = c.req.header('x-real-ip')?.trim();
    if (realIp) return realIp;
  }
  const incoming = (c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined)?.incoming;
  return incoming?.socket?.remoteAddress || 'local';
}

/**
 * 检查当前 IP 是否处于登录限流冷却期
 */
export function checkLoginRateLimit(ip: string, now = Date.now()): { blocked: boolean; retryAfterSec: number } {
  const rec = loginAttempts.get(ip);
  if (!rec) return { blocked: false, retryAfterSec: 0 };
  if (now >= rec.resetAt) {
    loginAttempts.delete(ip);
    return { blocked: false, retryAfterSec: 0 };
  }
  if (rec.count >= MAX_LOGIN_ATTEMPTS) {
    return { blocked: true, retryAfterSec: Math.max(1, Math.ceil((rec.resetAt - now) / 1000)) };
  }
  return { blocked: false, retryAfterSec: 0 };
}

export function recordLoginFailure(ip: string, now = Date.now()): void {
  const existing = loginAttempts.get(ip);
  if (existing && now < existing.resetAt) {
    existing.count += 1;
    return;
  }
  if (existing) {
    loginAttempts.delete(ip);
  }

  // 限制内存 Map 上限：先清理过期项，仍满时淘汰最早插入的记录
  if (loginAttempts.size >= MAX_TRACKED_IPS) {
    for (const [key, value] of loginAttempts.entries()) {
      if (now >= value.resetAt) loginAttempts.delete(key);
    }
    while (loginAttempts.size >= MAX_TRACKED_IPS) {
      const oldestKey = loginAttempts.keys().next().value;
      if (oldestKey === undefined) break;
      loginAttempts.delete(oldestKey);
    }
  }

  loginAttempts.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
}

export function clearLoginFailures(ip: string): void {
  loginAttempts.delete(ip);
}

/**
 * 仅供单元测试检查限流表大小与重置状态
 */
export function getTrackedLoginIpCountForTest(): number {
  return loginAttempts.size;
}

export function resetAuthStateForTest(): void {
  loginAttempts.clear();
  cachedGeneratedPassword = null;
  cachedGeneratedSecret = null;
}
