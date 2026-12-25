/**
 * 服务端启动入口
 * 负责初始化凭证与默认种子数据、监听 HTTP 端口并处理优雅退出
 */
import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { ensureAuthCredentials } from './auth.js';
import { getServerHost, getServerPort, shouldSeedOnEmpty } from './config.js';
import { closeDb } from './db.js';
import { seedFromMarkdownIfEmpty } from './import-md.js';

ensureAuthCredentials();

if (shouldSeedOnEmpty()) {
  const seeded = seedFromMarkdownIfEmpty(false);
  if (seeded.bookmarks > 0) {
    console.log(
      `[ticknav] Initialized SQLite from seed/nav: ${seeded.categories} categories, ${seeded.bookmarks} bookmarks`
    );
  }
}

const app = createApp();
const PORT = getServerPort();
const HOST = getServerHost();

const server = serve({ fetch: app.fetch, port: PORT, hostname: HOST }, (info) => {
  console.log(`[ticknav] Server listening on http://${HOST}:${info.port}`);
});

let shuttingDown = false;
const shutdown = () => {
  if (shuttingDown) return;
  shuttingDown = true;

  const forceTimer = setTimeout(() => {
    closeDb();
    process.exit(1);
  }, 5000);
  forceTimer.unref();

  server.close(() => {
    clearTimeout(forceTimer);
    closeDb();
    process.exit(0);
  });
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
