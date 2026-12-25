/**
 * 书签路由：/api/bookmarks/*
 * 负责书签增删改、置顶切换及安全协议校验
 */
import { Hono } from 'hono';
import { getDb, type BookmarkRow } from '../db.js';
import { isAuthenticated } from '../auth.js';
import { extractHostname, resolveExistingFaviconUrl, fetchFaviconInBackground } from '../favicon.js';
import { isSafeHttpUrl, isSafeIconUrl } from '../validation.js';

export function serializeBookmark(row: BookmarkRow) {
  const hostname = extractHostname(row.url);
  const iconUrl = row.icon || resolveExistingFaviconUrl(hostname) || null;
  return {
    id: row.id,
    title: row.title,
    url: row.url,
    desc: row.description || '',
    categoryId: row.category_id,
    subCategory: row.sub_category || '',
    icon: row.icon || '',
    iconUrl,
    hostname,
    isPinned: row.is_pinned === 1,
    isPublic: row.is_public === 1,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const bookmarkRoutes = new Hono();

bookmarkRoutes.post('/', async (c) => {
  if (!isAuthenticated(c)) return c.json({ error: '请先解锁私密模式' }, 401);

  const body = await c.req
    .json<{
      title?: string;
      url?: string;
      desc?: string;
      categoryId?: string;
      subCategory?: string;
      icon?: string;
      isPinned?: boolean;
      isPublic?: boolean;
    }>()
    .catch(() => null);

  const title = body?.title?.trim();
  const url = body?.url?.trim();
  const categoryId = body?.categoryId?.trim();
  const icon = body?.icon?.trim() || '';

  if (!title || !url || !categoryId) {
    return c.json({ error: '标题、网址和分类为必填项' }, 400);
  }
  if (!isSafeHttpUrl(url)) {
    return c.json({ error: '网址仅支持 http:// 或 https:// 协议' }, 400);
  }
  if (!isSafeIconUrl(icon)) {
    return c.json({ error: '图标地址格式不合法' }, 400);
  }

  const db = getDb();
  const catExists = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId);
  if (!catExists) {
    return c.json({ error: '所选分类不存在' }, 400);
  }

  const now = Date.now();
  const maxOrder = db
    .prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM bookmarks WHERE category_id = ?')
    .get(categoryId) as { m: number };

  const result = db
    .prepare(
      `INSERT INTO bookmarks
        (title, url, description, category_id, sub_category, icon, is_pinned, is_public, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      title,
      url,
      body?.desc?.trim() || null,
      categoryId,
      body?.subCategory?.trim() || null,
      icon || null,
      body?.isPinned ? 1 : 0,
      body?.isPublic ? 1 : 0,
      maxOrder.m + 1,
      now,
      now
    );

  const created = db
    .prepare('SELECT * FROM bookmarks WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as unknown as BookmarkRow;

  if (!icon) {
    void fetchFaviconInBackground(created.url);
  }

  return c.json({ ok: true, bookmark: serializeBookmark(created) }, 201);
});

bookmarkRoutes.put('/:id', async (c) => {
  if (!isAuthenticated(c)) return c.json({ error: '请先解锁私密模式' }, 401);

  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) return c.json({ error: '无效的书签 ID' }, 400);

  const body = await c.req
    .json<{
      title?: string;
      url?: string;
      desc?: string;
      categoryId?: string;
      subCategory?: string;
      icon?: string;
      isPinned?: boolean;
      isPublic?: boolean;
    }>()
    .catch(() => null);

  const title = body?.title?.trim();
  const url = body?.url?.trim();
  const categoryId = body?.categoryId?.trim();
  const icon = body?.icon?.trim() || '';

  if (!title || !url || !categoryId) {
    return c.json({ error: '标题、网址和分类为必填项' }, 400);
  }
  if (!isSafeHttpUrl(url)) {
    return c.json({ error: '网址仅支持 http:// 或 https:// 协议' }, 400);
  }
  if (!isSafeIconUrl(icon)) {
    return c.json({ error: '图标地址格式不合法' }, 400);
  }

  const db = getDb();
  const existing = db.prepare('SELECT * FROM bookmarks WHERE id = ?').get(id) as unknown as BookmarkRow | undefined;
  if (!existing) return c.json({ error: '书签不存在' }, 404);

  const catExists = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId);
  if (!catExists) {
    return c.json({ error: '所选分类不存在' }, 400);
  }

  db.prepare(
    `UPDATE bookmarks
     SET title = ?, url = ?, description = ?, category_id = ?, sub_category = ?, icon = ?,
         is_pinned = ?, is_public = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    title,
    url,
    body?.desc?.trim() || null,
    categoryId,
    body?.subCategory?.trim() || null,
    icon || null,
    body?.isPinned ? 1 : 0,
    body?.isPublic ? 1 : 0,
    Date.now(),
    id
  );

  const updated = db.prepare('SELECT * FROM bookmarks WHERE id = ?').get(id) as unknown as BookmarkRow;
  if (!icon && updated.url !== existing.url) {
    void fetchFaviconInBackground(updated.url);
  }

  return c.json({ ok: true, bookmark: serializeBookmark(updated) });
});

bookmarkRoutes.patch('/:id/pin', (c) => {
  if (!isAuthenticated(c)) return c.json({ error: '请先解锁私密模式' }, 401);

  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) return c.json({ error: '无效的书签 ID' }, 400);

  const db = getDb();
  const existing = db.prepare('SELECT * FROM bookmarks WHERE id = ?').get(id) as unknown as BookmarkRow | undefined;
  if (!existing) return c.json({ error: '书签不存在' }, 404);

  const nextPinned = existing.is_pinned === 1 ? 0 : 1;
  db.prepare('UPDATE bookmarks SET is_pinned = ?, updated_at = ? WHERE id = ?').run(nextPinned, Date.now(), id);

  const updated = db.prepare('SELECT * FROM bookmarks WHERE id = ?').get(id) as unknown as BookmarkRow;
  return c.json({ ok: true, bookmark: serializeBookmark(updated) });
});

bookmarkRoutes.delete('/:id', (c) => {
  if (!isAuthenticated(c)) return c.json({ error: '请先解锁私密模式' }, 401);

  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) return c.json({ error: '无效的书签 ID' }, 400);

  const db = getDb();
  db.prepare('DELETE FROM bookmarks WHERE id = ?').run(id);
  return c.json({ ok: true, id });
});
