/**
 * 数据导入导出路由：/api/transfer/*
 * 全部接口均要求已解锁管理员会话，导入在单个 SQLite 事务内原子执行
 */
import { Hono } from 'hono';
import { isAuthenticated } from '../auth.js';
import { getDb, type BookmarkRow, type CategoryRow } from '../db.js';
import {
  parseJsonBackup,
  parseMarkdownBackup,
  parseNetscapeHtml,
  serializeToJson,
  serializeToMarkdown,
  type ParsedTransferData,
} from '../transfer.js';
import { normalizeUrlForDedup } from '../validation.js';

const MAX_IMPORT_BYTES = 5 * 1024 * 1024; // 5MB 上限

export const transferRoutes = new Hono();

transferRoutes.get('/export', (c) => {
  if (!isAuthenticated(c)) {
    return c.json({ error: '请先解锁私密模式', code: 'UNAUTHORIZED' }, 401);
  }

  const format = (c.req.query('format') || 'json').toLowerCase();
  if (format !== 'json' && format !== 'markdown') {
    return c.json({ error: '不支持的导出格式', code: 'INVALID_FORMAT' }, 400);
  }

  const db = getDb();
  const categories = db
    .prepare('SELECT id, title, icon, sort_order FROM categories ORDER BY sort_order ASC, id ASC')
    .all() as unknown as CategoryRow[];
  const bookmarks = db
    .prepare('SELECT * FROM bookmarks ORDER BY sort_order ASC, id ASC')
    .all() as unknown as BookmarkRow[];

  const dateTag = new Date().toISOString().slice(0, 10);

  if (format === 'markdown') {
    const markdown = serializeToMarkdown(categories, bookmarks);
    return new Response(markdown, {
      status: 200,
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Content-Disposition': `attachment; filename="ticknav-backup-${dateTag}.md"`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const payload = serializeToJson(categories, bookmarks);
  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="ticknav-backup-${dateTag}.json"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
});

transferRoutes.post('/import', async (c) => {
  if (!isAuthenticated(c)) {
    return c.json({ error: '请先解锁私密模式', code: 'UNAUTHORIZED' }, 401);
  }

  const contentLength = Number(c.req.header('content-length') || 0);
  if (contentLength > MAX_IMPORT_BYTES + 65536) {
    return c.json({ error: '导入文件过大（最大支持 5MB）', code: 'PAYLOAD_TOO_LARGE' }, 413);
  }

  const body = await c.req
    .json<{
      format?: 'html' | 'json' | 'markdown';
      content?: string;
      mode?: 'merge' | 'replace';
      defaultPublic?: boolean;
    }>()
    .catch(() => null);

  if (!body || typeof body.content !== 'string' || !body.content.trim()) {
    return c.json({ error: '导入内容不能为空', code: 'BAD_REQUEST' }, 400);
  }

  if (Buffer.byteLength(body.content, 'utf-8') > MAX_IMPORT_BYTES) {
    return c.json({ error: '导入文件过大（最大支持 5MB）', code: 'PAYLOAD_TOO_LARGE' }, 413);
  }

  const format = body.format;
  if (format !== 'html' && format !== 'json' && format !== 'markdown') {
    return c.json({ error: '不支持的导入格式', code: 'INVALID_FORMAT' }, 400);
  }

  const mode = body.mode === 'replace' ? 'replace' : 'merge';
  const defaultPublic = Boolean(body.defaultPublic);

  let parsed: ParsedTransferData;
  try {
    if (format === 'html') {
      parsed = parseNetscapeHtml(body.content, defaultPublic);
    } else if (format === 'json') {
      parsed = parseJsonBackup(body.content);
    } else {
      parsed = parseMarkdownBackup(body.content, defaultPublic);
    }
  } catch {
    return c.json({ error: '文件解析失败，请检查文件格式', code: 'INVALID_FORMAT' }, 400);
  }

  if (parsed.bookmarks.length === 0 && (mode === 'replace' || parsed.categories.length === 0)) {
    return c.json({ error: '未在文件中找到可导入的书签', code: 'EMPTY_IMPORT' }, 400);
  }

  const db = getDb();
  const now = Date.now();
  let categoriesAdded = 0;
  let bookmarksAdded = 0;
  let skippedDuplicates = 0;

  db.exec('BEGIN');
  try {
    if (mode === 'replace') {
      db.exec('DELETE FROM bookmarks; DELETE FROM categories;');
    }

    const existingCats = db
      .prepare('SELECT id, title, sort_order FROM categories ORDER BY sort_order ASC, id ASC')
      .all() as unknown as Array<{ id: string; title: string; sort_order: number }>;

    const titleToCatId = new Map<string, string>();
    const existingCatIds = new Set<string>();
    let nextCatOrder = 0;

    for (const row of existingCats) {
      titleToCatId.set(row.title, row.id);
      existingCatIds.add(row.id);
      if (row.sort_order > nextCatOrder) nextCatOrder = row.sort_order;
    }

    const insertCat = db.prepare(
      'INSERT INTO categories (id, title, icon, sort_order) VALUES (?, ?, ?, ?)'
    );

    const resolveCategoryId = (title: string, icon = 'folder', preferredId?: string): string => {
      const cleanTitle = title.trim() || 'Imported';
      const byTitle = titleToCatId.get(cleanTitle);
      if (byTitle) return byTitle;

      let id = preferredId && !existingCatIds.has(preferredId) ? preferredId : '';
      if (!id) {
        id = `cat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
      }
      nextCatOrder += 1;
      insertCat.run(id, cleanTitle, icon || 'folder', nextCatOrder);
      titleToCatId.set(cleanTitle, id);
      existingCatIds.add(id);
      categoriesAdded += 1;
      return id;
    };

    for (const cat of parsed.categories) {
      resolveCategoryId(cat.title, cat.icon, cat.id);
    }

    const existingUrls = new Set<string>();
    const catMaxOrder = new Map<string, number>();

    if (mode === 'merge') {
      const rows = db
        .prepare('SELECT url, category_id, sort_order FROM bookmarks')
        .all() as unknown as Array<{ url: string; category_id: string; sort_order: number }>;
      for (const r of rows) {
        existingUrls.add(normalizeUrlForDedup(r.url));
        const cur = catMaxOrder.get(r.category_id) || 0;
        if (r.sort_order > cur) catMaxOrder.set(r.category_id, r.sort_order);
      }
    }

    const insertBm = db.prepare(
      `INSERT INTO bookmarks
        (title, url, description, category_id, sub_category, icon, is_pinned, is_public, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const bm of parsed.bookmarks) {
      const normalized = normalizeUrlForDedup(bm.url);
      if (mode === 'merge' && existingUrls.has(normalized)) {
        skippedDuplicates += 1;
        continue;
      }

      const categoryId = resolveCategoryId(bm.categoryTitle, 'folder', bm.categoryId);
      const nextOrder = (catMaxOrder.get(categoryId) || 0) + 1;
      catMaxOrder.set(categoryId, nextOrder);

      insertBm.run(
        bm.title,
        bm.url,
        bm.desc || null,
        categoryId,
        bm.subCategory || null,
        bm.icon || null,
        bm.isPinned ? 1 : 0,
        bm.isPublic ? 1 : 0,
        nextOrder,
        now,
        now
      );

      existingUrls.add(normalized);
      bookmarksAdded += 1;
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return c.json({
    ok: true,
    stats: {
      categoriesAdded,
      bookmarksAdded,
      skippedDuplicates,
      skippedInvalid: parsed.skippedInvalid,
    },
  });
});
