/**
 * Favicon 缓存与安全读取模块
 * 优先查找 DATA_DIR/favicons，再回退到 public/favicons，新站点在后台异步抓取落盘
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { getFaviconDataDir } from './db.js';

const PUBLIC_FAVICON_DIR = path.resolve(process.cwd(), 'public', 'favicons');
const inFlightFetches = new Map<string, Promise<void>>();

const IMAGE_MIME_TO_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
  'image/x-icon': '.ico',
  'image/vnd.microsoft.icon': '.ico',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
};

const EXT_TO_MIME: Record<string, string> = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

export function extractHostname(rawUrl: string): string {
  try {
    const u = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    return u.hostname.toLowerCase();
  } catch {
    return rawUrl.replace(/^https?:\/\//, '').split('/')[0].toLowerCase();
  }
}

/**
 * 判断主机名是否为本机或内网/保留地址，避免将内网域名泄露给第三方 Favicon 服务
 */
export function isPrivateOrLocalHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }

  // IPv4 私有/回环/链路本地/CGNAT/未指定地址
  if (
    /^(0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(
      host
    )
  ) {
    return true;
  }

  // IPv6 回环、未指定、ULA (fc00::/7)、链路本地 (fe80::/10) 与 IPv4-mapped (::ffff:)
  if (host.includes(':')) {
    if (
      host === '::' ||
      host === '::1' ||
      /^f[cd][0-9a-f]{2}:/i.test(host) ||
      /^fe[89ab][0-9a-f]:/i.test(host) ||
      host.startsWith('::ffff:')
    ) {
      return true;
    }
  }

  return false;
}

function safeHostFilename(hostname: string): string {
  return hostname.replace(/[^a-z0-9.-]/gi, '_');
}

const FAVICON_LOOKUP_EXTS = ['.webp', '.png', '.svg', '.ico', '.jpg'];

/**
 * 一次性扫描两个 favicon 目录构建文件名集合，供列表接口批量复用以减少同步 stat 开销
 */
export function buildFaviconIndex(): Set<string> {
  const files = new Set<string>();
  for (const dir of [getFaviconDataDir(), PUBLIC_FAVICON_DIR]) {
    try {
      for (const name of fs.readdirSync(dir)) {
        files.add(name);
      }
    } catch {
      // 目录不存在时静默忽略
    }
  }
  return files;
}

/**
 * 查找本地已有的 favicon 路径（优先 data/favicons，再查 public/favicons）
 */
export function resolveExistingFaviconUrl(hostname: string, existingFiles?: Set<string>): string | null {
  const base = safeHostFilename(hostname);
  if (existingFiles) {
    for (const ext of FAVICON_LOOKUP_EXTS) {
      const filename = `${base}${ext}`;
      if (existingFiles.has(filename)) {
        return `/favicons/${encodeURIComponent(filename)}`;
      }
    }
    return null;
  }
  for (const dir of [getFaviconDataDir(), PUBLIC_FAVICON_DIR]) {
    for (const ext of FAVICON_LOOKUP_EXTS) {
      if (fs.existsSync(path.join(dir, `${base}${ext}`))) {
        return `/favicons/${encodeURIComponent(`${base}${ext}`)}`;
      }
    }
  }
  return null;
}

/**
 * 异步抓取新站点 Favicon 落盘到 data/favicons（跳过内网地址、校验图片 MIME、同主机名并发去重）
 */
export function fetchFaviconInBackground(rawUrl: string): Promise<void> {
  const hostname = extractHostname(rawUrl);
  if (isPrivateOrLocalHost(hostname)) {
    return Promise.resolve();
  }
  if (resolveExistingFaviconUrl(hostname)) {
    return Promise.resolve();
  }

  const existingTask = inFlightFetches.get(hostname);
  if (existingTask) return existingTask;

  const task = (async () => {
    const base = safeHostFilename(hostname);
    const candidates = [
      `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=128`,
      `https://icons.duckduckgo.com/ip3/${encodeURIComponent(hostname)}.ico`,
    ];

    const faviconDataDir = getFaviconDataDir();
    for (const candidate of candidates) {
      try {
        const res = await fetch(candidate, {
          signal: AbortSignal.timeout(5000),
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TickNavFaviconBot/1.0)' },
        });
        if (!res.ok) continue;

        const mediaType = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        const ext = IMAGE_MIME_TO_EXT[mediaType];
        if (!ext) continue;

        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length < 100 || buf.length > 512 * 1024) continue;

        await fsp.mkdir(faviconDataDir, { recursive: true });
        await fsp.writeFile(path.join(faviconDataDir, `${base}${ext}`), buf);
        return;
      } catch {
        // 静默回退到下一个抓取源
      }
    }
  })().finally(() => {
    inFlightFetches.delete(hostname);
  });

  inFlightFetches.set(hostname, task);
  return task;
}

export async function readFaviconFile(filename: string): Promise<{ buf: Buffer; mime: string } | null> {
  const clean = path.basename(filename);
  const ext = path.extname(clean).toLowerCase();
  const mime = EXT_TO_MIME[ext];
  if (!mime) return null;

  for (const dir of [getFaviconDataDir(), PUBLIC_FAVICON_DIR]) {
    const fullPath = path.join(dir, clean);
    try {
      const buf = await fsp.readFile(fullPath);
      return { buf, mime };
    } catch {
      // 文件不存在则继续查下一个目录
    }
  }
  return null;
}
