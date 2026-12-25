/**
 * 认证路由：/api/auth/*
 * 提供登录状态查询、带限流保护的密码解锁与退出锁定接口
 */
import { Hono } from 'hono';
import {
  isAuthenticated,
  verifyPassword,
  setAuthCookie,
  clearAuthCookie,
  getClientIp,
  checkLoginRateLimit,
  recordLoginFailure,
  clearLoginFailures,
} from '../auth.js';

export const authRoutes = new Hono();

authRoutes.get('/me', (c) => {
  return c.json({ authenticated: isAuthenticated(c) });
});

authRoutes.post('/login', async (c) => {
  const ip = getClientIp(c);
  const limit = checkLoginRateLimit(ip);
  if (limit.blocked) {
    const minutes = Math.ceil(limit.retryAfterSec / 60);
    c.header('Retry-After', String(limit.retryAfterSec));
    return c.json({ error: `尝试次数过多，请 ${minutes} 分钟后再试`, code: 'RATE_LIMITED', retryAfterMin: minutes }, 429);
  }

  const body = await c.req.json<{ password?: string }>().catch(() => ({ password: '' }));
  if (!body.password || !verifyPassword(body.password)) {
    recordLoginFailure(ip);
    return c.json({ error: '访问密码错误', code: 'INVALID_PASSWORD' }, 401);
  }

  clearLoginFailures(ip);
  setAuthCookie(c);
  return c.json({ ok: true, authenticated: true });
});

authRoutes.post('/logout', (c) => {
  clearAuthCookie(c);
  return c.json({ ok: true, authenticated: false });
});
