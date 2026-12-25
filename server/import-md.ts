/**
 * Markdown 种子导入模块
 * 数据库为空时，从 seed/nav/*.md 解析分类与书签并写入 SQLite
 */
import fs from 'node:fs';
import path from 'node:path';
import { getDb } from './db.js';
import { isSafeHttpUrl, isSafeIconUrl } from './validation.js';

export interface ParsedBookmark {
  title: string;
  url: string;
  desc?: string;
  icon?: string;
  subCategory?: string;
  isPinned: boolean;
  isPublic: boolean;
}

export function parseFrontmatter(raw: string): { meta: Record<string, string>; body: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { meta: {}, body: raw };
  const meta: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^\s*([\w-]+)\s*:\s*(.+?)\s*$/);
    if (kv) {
      meta[kv[1]] = kv[2].replace(/^["']|["']$/g, '');
    }
  }
  return { meta, body: match[2] };
}

export function parseMarkdownBookmarksWithStats(body: string): {
  items: ParsedBookmark[];
  skippedInvalid: number;
} {
  const lines = body.split(/\r?\n/);
  const items: ParsedBookmark[] = [];
  let skippedInvalid = 0;
  let currentSub: string | undefined;

  const linkRegex = /^(?:[-*+]|\d+\.)\s+\[(.*?)\]\((.*?)\)(?:\s*[-—:]?\s*(.*?))?$/;
  const headingRegex = /^#{2,3}\s+(.+)$/;
  const customIconRegex = /\{icon:\s*([^}]+)\}/i;
  const pinnedRegex = /\{(?:pinned|pin)\}/i;
  const publicRegex = /\{(?:public|pub)\}/i;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const h = line.match(headingRegex);
    if (h) {
      currentSub = h[1].trim();
      continue;
    }

    const m = line.match(linkRegex);
    if (!m) continue;

    const title = m[1].trim();
    const url = m[2].trim();
    if (!title || !isSafeHttpUrl(url)) {
      skippedInvalid += 1;
      continue;
    }

    let rawDesc = (m[3] || '').trim();
    let icon: string | undefined;
    let isPinned = false;
    let isPublic = false;

    if (pinnedRegex.test(rawDesc)) {
      isPinned = true;
      rawDesc = rawDesc.replace(pinnedRegex, '').trim();
    }
    if (publicRegex.test(rawDesc)) {
      isPublic = true;
      rawDesc = rawDesc.replace(publicRegex, '').trim();
    }
    const iconMatch = rawDesc.match(customIconRegex);
    if (iconMatch) {
      const candidateIcon = iconMatch[1].trim();
      if (isSafeIconUrl(candidateIcon)) {
        icon = candidateIcon;
      }
      rawDesc = rawDesc.replace(customIconRegex, '').trim();
    }

    const desc = rawDesc.replace(/^[-—:]\s*/, '').trim() || undefined;
    items.push({ title, url, desc, icon, subCategory: currentSub, isPinned, isPublic });
  }

  return { items, skippedInvalid };
}

export function parseMarkdownBookmarks(body: string): ParsedBookmark[] {
  return parseMarkdownBookmarksWithStats(body).items;
}

/**
 * 若数据库为空，则从 seed/nav/*.md 无损导入初始书签
 */
export function seedFromMarkdownIfEmpty(force = false): { categories: number; bookmarks: number } {
  const db = getDb();
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM bookmarks').get() as { cnt: number };
  if (!force && countRow.cnt > 0) {
    return { categories: 0, bookmarks: 0 };
  }

  const seedDir = path.resolve(process.cwd(), 'seed', 'nav');
  if (!fs.existsSync(seedDir)) {
    return { categories: 0, bookmarks: 0 };
  }

  const files = fs.readdirSync(seedDir).filter((f) => f.endsWith('.md')).sort();
  const now = Date.now();

  const insertCat = db.prepare(
    'INSERT OR REPLACE INTO categories (id, title, icon, sort_order) VALUES (?, ?, ?, ?)'
  );
  const insertBm = db.prepare(
    `INSERT INTO bookmarks
      (title, url, description, category_id, sub_category, icon, is_pinned, is_public, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  let catCount = 0;
  let bmCount = 0;

  db.exec('BEGIN');
  try {
    if (force) {
      db.exec('DELETE FROM bookmarks; DELETE FROM categories;');
    }

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const id = file.replace(/\.md$/, '');
      const raw = fs.readFileSync(path.join(seedDir, file), 'utf-8');
      const { meta, body } = parseFrontmatter(raw);
      const title = meta.title || id;
      const icon = meta.icon || 'folder';
      const order = Number(meta.order) || i + 1;

      insertCat.run(id, title, icon, order);
      catCount++;

      const items = parseMarkdownBookmarks(body);
      for (let j = 0; j < items.length; j++) {
        const it = items[j];
        insertBm.run(
          it.title,
          it.url,
          it.desc ?? null,
          id,
          it.subCategory ?? null,
          it.icon ?? null,
          it.isPinned ? 1 : 0,
          it.isPublic ? 1 : 0,
          j + 1,
          now,
          now
        );
        bmCount++;
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return { categories: catCount, bookmarks: bmCount };
}

// 支持作为独立 CLI 执行：npm run seed
const isMain = process.argv[1] && path.resolve(process.argv[1]).endsWith('import-md.ts');
if (isMain) {
  const force = process.argv.includes('--force');
  const res = seedFromMarkdownIfEmpty(force);
  console.log(`Seed complete: ${res.categories} categories, ${res.bookmarks} bookmarks.`);
}
