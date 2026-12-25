/**
 * Hono 应用工厂模块
 * 聚合安全中间件、API 路由、Favicon 服务与前端静态资源，支持独立单元测试
 */
import fs from 'node:fs';
import path from 'node:path';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { secureHeaders } from 'hono/secure-headers';
import { serveStatic } from '@hono/node-server/serve-static';
import { getDb, type BookmarkRow, type CategoryRow } from './db.js';
import { isAuthenticated } from './auth.js';
import { getSiteConfig, shouldTrustProxy } from './config.js';
import { buildFaviconIndex, readFaviconFile } from './favicon.js';
import { escapeHtml } from './validation.js';
import { authRoutes } from './routes/auth.js';
import { bookmarkRoutes, serializeBookmark } from './routes/bookmarks.js';
import { categoryRoutes } from './routes/categories.js';
import { transferRoutes } from './routes/transfer.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const MAX_API_BODY_BYTES = 5 * 1024 * 1024 + 65536;

/**
 * 渲染并缓存前端入口 HTML，将环境变量中的站点标题与描述动态注入首屏
 */
function loadRenderedIndexHtml(clientDir: string): string {
  const rawHtml = fs.readFileSync(path.join(clientDir, 'index.html'), 'utf-8');
  const site = getSiteConfig();
  const defaultDesc =
    site.defaultLocale === 'en'
      ? `${site.title} — An ultra-lightweight self-hosted bookmark startpage powered by Node 24 SQLite, Hono, and React.`
      : `${site.title} — 基于 Node 24 与 SQLite 的极简高速自托管导航站，本地缓存秒开，实时在线管理。`;
  const htmlLang = site.defaultLocale === 'en' ? 'en' : 'zh-CN';
  return rawHtml
    .replace(/<html\s+lang="[^"]*"/, `<html lang="${htmlLang}"`)
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(site.title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
      `<meta name="description" content="${escapeHtml(site.description || defaultDesc)}" />`
    );
}

export function createApp(): Hono {
  const app = new Hono();

  // 基础安全响应头（X-Content-Type-Options, X-Frame-Options, Referrer-Policy 等）
  app.use('*', secureHeaders());

  // 真实流式请求体上限控制（同时覆盖 Content-Length 与 chunked 分块传输）
  app.use(
    '/api/*',
    bodyLimit({
      maxSize: MAX_API_BODY_BYTES,
      onError: (c) => c.json({ error: '请求体过大', code: 'PAYLOAD_TOO_LARGE' }, 413),
    })
  );

  // 同源 Origin / Referer 校验（CSRF 防护）
  app.use('/api/*', async (c, next) => {
    if (STATE_CHANGING_METHODS.has(c.req.method)) {
      const source = c.req.header('origin') || c.req.header('referer');
      if (source) {
        const expectedHost =
          (shouldTrustProxy() && c.req.header('x-forwarded-host')?.split(',')[0]?.trim()) ||
          c.req.header('host') ||
          new URL(c.req.url).host;
        try {
          const sourceHost = new URL(source).host;
          if (sourceHost !== expectedHost) {
            return c.json({ error: '跨站请求被拒绝', code: 'CSRF_REJECTED' }, 403);
          }
        } catch {
          return c.json({ error: '无效的请求来源', code: 'CSRF_REJECTED' }, 403);
        }
      }
    }
    await next();
  });

  app.onError((err, c) => {
    console.error('[ticknav] Unhandled error:', err);
    return c.json({ error: '服务器内部错误', code: 'INTERNAL_ERROR' }, 500);
  });

  // 健康检查接口（不暴露未认证用户的私密书签总数）
  app.get('/api/health', (c) => {
    getDb().prepare('SELECT 1').get();
    const mem = process.memoryUsage();
    return c.json({
      ok: true,
      status: 'healthy',
      rssMB: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
    });
  });

  app.get('/api/nav', (c) => {
    const authed = isAuthenticated(c);
    const db = getDb();

    // 未登录时仅返回包含至少一个公开书签的分类，避免暴露私密分类名称
    const categories = (
      authed
        ? db
            .prepare('SELECT id, title, icon, sort_order FROM categories ORDER BY sort_order ASC, id ASC')
            .all()
        : db
            .prepare(
              `SELECT DISTINCT c.id, c.title, c.icon, c.sort_order
               FROM categories c
               INNER JOIN bookmarks b ON b.category_id = c.id
               WHERE b.is_public = 1
               ORDER BY c.sort_order ASC, c.id ASC`
            )
            .all()
    ) as unknown as CategoryRow[];

    const bookmarks = (
      authed
        ? db.prepare('SELECT * FROM bookmarks ORDER BY sort_order ASC, id ASC').all()
        : db.prepare('SELECT * FROM bookmarks WHERE is_public = 1 ORDER BY sort_order ASC, id ASC').all()
    ) as unknown as BookmarkRow[];

    const faviconFiles = buildFaviconIndex();

    return c.json(
      {
        authenticated: authed,
        site: getSiteConfig(),
        categories: categories.map((cat) => ({
          id: cat.id,
          title: cat.title,
          icon: cat.icon,
          sortOrder: cat.sort_order,
        })),
        bookmarks: bookmarks.map((b) => serializeBookmark(b, faviconFiles)),
      },
      200,
      { 'Cache-Control': 'no-store' }
    );
  });

  app.route('/api/auth', authRoutes);
  app.route('/api/bookmarks', bookmarkRoutes);
  app.route('/api/categories', categoryRoutes);
  app.route('/api/transfer', transferRoutes);

  // 未命中的 /api/* 统一返回 404 JSON，避免落入生产环境 SPA 兜底返回 200 HTML
  app.all('/api/*', (c) => c.json({ error: '接口不存在', code: 'NOT_FOUND' }, 404));

  // 本地图标服务：对 SVG 施加沙箱 CSP，避免远程图标携带脚本引发同源 XSS
  app.get('/favicons/:file', async (c) => {
    const found = await readFaviconFile(c.req.param('file'));
    if (!found) return c.notFound();
    const headers: Record<string, string> = {
      'Content-Type': found.mime,
      'Cache-Control': 'public, max-age=2592000, immutable',
      'X-Content-Type-Options': 'nosniff',
    };
    if (found.mime === 'image/svg+xml') {
      headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
    }
    return new Response(new Uint8Array(found.buf), { headers });
  });

  app.use('/icons/*', serveStatic({ root: './public' }));

  const clientDir = path.resolve(process.cwd(), 'dist', 'client');
  if (fs.existsSync(clientDir)) {
    const cachedIndexHtml = loadRenderedIndexHtml(clientDir);
    // 首页与 /index.html 优先返回已注入环境变量标题/描述的 HTML
    app.get('/', (c) => c.html(cachedIndexHtml));
    app.get('/index.html', (c) => c.html(cachedIndexHtml));
    app.use('/*', serveStatic({ root: './dist/client' }));
    app.get('*', (c) => c.html(cachedIndexHtml));
  }

  return app;
}
