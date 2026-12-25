/**
 * Favicon 缓存与安全读取模块
 * 优先查找 DATA_DIR/favicons，再回退到 public/favicons，新站点在后台异步抓取落盘
 */
import fs from 'node:fs';
import path from 'node:path';
import { getFaviconDataDir } from './db.js';

const PUBLIC_FAVICON_DIR = path.resolve(process.cwd(), 'public', 'favicons');

export function extractHostname(rawUrl: string): string {
  try {
    const u = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    return u.hostname.toLowerCase();
  } catch {
    return rawUrl.replace(/^https?:\/\//, '').split('/')[0].toLowerCase();
  }
}

function safeHostFilename(hostname: string): string {
  return hostname.replace(/[^a-z0-9.-]/gi, '_');
}

/**
 * 查找本地已有的 favicon 路径（优先 data/favicons，再查 public/favicons）
 */
export function resolveExistingFaviconUrl(hostname: string): string | null {
  const base = safeHostFilename(hostname);
  const exts = ['.webp', '.png', '.svg', '.ico'];
  for (const dir of [getFaviconDataDir(), PUBLIC_FAVICON_DIR]) {
    for (const ext of exts) {
      if (fs.existsSync(path.join(dir, `${base}${ext}`))) {
        return `/favicons/${encodeURIComponent(`${base}${ext}`)}`;
      }
    }
  }
  return null;
}

/**
 * 异步抓取新站点 Favicon 落盘到 data/favicons（跳过内网地址，零重型图片依赖）
 */
export async function fetchFaviconInBackground(rawUrl: string): Promise<void> {
  const hostname = extractHostname(rawUrl);
  if (!hostname || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|localhost|\[?::1\]?$)/i.test(hostname)) {
    return;
  }
  if (resolveExistingFaviconUrl(hostname)) return;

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
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 100 || buf.length > 512 * 1024) continue;

      let ext = '.png';
      if (contentType.includes('svg')) ext = '.svg';
      else if (contentType.includes('webp')) ext = '.webp';
      else if (contentType.includes('icon') || contentType.includes('ico')) ext = '.ico';

      fs.mkdirSync(faviconDataDir, { recursive: true });
      fs.writeFileSync(path.join(faviconDataDir, `${base}${ext}`), buf);
      return;
    } catch {
      // 静默回退到下一个抓取源
    }
  }
}

export function readFaviconFile(filename: string): { buf: Buffer; mime: string } | null {
  const clean = path.basename(filename);
  const mimeMap: Record<string, string> = {
    '.webp': 'image/webp',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
  };
  const ext = path.extname(clean).toLowerCase();
  const mime = mimeMap[ext];
  if (!mime) return null;

  for (const dir of [getFaviconDataDir(), PUBLIC_FAVICON_DIR]) {
    const fullPath = path.join(dir, clean);
    if (fs.existsSync(fullPath)) {
      return { buf: fs.readFileSync(fullPath), mime };
    }
  }
  return null;
}
