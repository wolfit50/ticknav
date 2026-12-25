/**
 * 书签路由：/api/bookmarks/*
 * 负责书签增删改、置顶切换、批量排序及安全协议校验
 */
import { Hono } from 'hono';
import { getDb, type BookmarkRow } from '../db.js';
import { isAuthenticated } from '../auth.js';
import { extractHostname, resolveExistingFaviconUrl, fetchFaviconInBackground } from '../favicon.js';
import { isSafeHttpUrl, isSafeIconUrl } from '../validation.js';

export function serializeBookmark(row: BookmarkRow, faviconFiles?: Set<string>) {
  const hostname = extractHostname(row.url);
  const iconUrl = row.icon || resolveExistingFaviconUrl(hostname, faviconFiles) || null;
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
  if (!isAuthenticated(c)) return c.json({ error: '请先解锁私密模式', code: 'UNAUTHORIZED' }, 401);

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
    return c.json({ error: '标题、网址和分类为必填项', code: 'BAD_REQUEST' }, 400);
  }
  if (!isSafeHttpUrl(url)) {
    return c.json({ error: '网址仅支持 http:// 或 https:// 协议', code: 'INVALID_URL' }, 400);
  }
  if (!isSafeIconUrl(icon)) {
    return c.json({ error: '图标地址格式不合法', code: 'INVALID_ICON' }, 400);
  }

  const db = getDb();
  const catExists = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId);
  if (!catExists) {
    return c.json({ error: '所选分类不存在', code: 'INVALID_CATEGORY' }, 400);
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

/**
 * 批量更新书签排序（支持同分组内排序及跨分类/跨子分组移动）
 */
bookmarkRoutes.patch('/reorder', async (c) => {
  if (!isAuthenticated(c)) return c.json({ error: '请先解锁私密模式', code: 'UNAUTHORIZED' }, 401);

  const body = await c.req
    .json<{
      items?: Array<{
        id?: number;
        categoryId?: string;
        subCategory?: string;
        sortOrder?: number;
      }>;
    }>()
    .catch(() => null);

  if (!body || !Array.isArray(body.items) || body.items.length === 0) {
    return c.json({ error: '排序参数不能为空', code: 'BAD_REQUEST' }, 400);
  }
  if (body.items.length > 2000) {
    return c.json({ error: '单次排序条目超出限制', code: 'PAYLOAD_TOO_LARGE' }, 400);
  }

  const db = getDb();
  const validCatIds = new Set(
    (db.prepare('SELECT id FROM categories').all() as unknown as Array<{ id: string }>).map((r) => r.id)
  );

  const normalizedItems: Array<{
    id: number;
    categoryId?: string;
    subCategory?: string;
    sortOrder: number;
  }> = [];

  for (const item of body.items) {
    const id = Number(item?.id);
    const sortOrder = Number(item?.sortOrder);
    if (!Number.isInteger(id) || id <= 0 || !Number.isFinite(sortOrder)) {
      return c.json({ error: '无效的排序参数', code: 'BAD_REQUEST' }, 400);
    }
    const categoryId = typeof item.categoryId === 'string' && item.categoryId.trim() ? item.categoryId.trim() : undefined;
    if (categoryId && !validCatIds.has(categoryId)) {
      return c.json({ error: '目标分类不存在', code: 'INVALID_CATEGORY' }, 400);
    }
    const subCategory = typeof item.subCategory === 'string' ? item.subCategory.trim() : undefined;
    normalizedItems.push({ id, categoryId, subCategory, sortOrder: Math.round(sortOrder) });
  }

  const now = Date.now();
  const updateOrderOnly = db.prepare('UPDATE bookmarks SET sort_order = ?, updated_at = ? WHERE id = ?');
  const updateSubAndOrder = db.prepare(
    'UPDATE bookmarks SET sub_category = ?, sort_order = ?, updated_at = ? WHERE id = ?'
  );
  const updateWithGroup = db.prepare(
    'UPDATE bookmarks SET category_id = ?, sub_category = ?, sort_order = ?, updated_at = ? WHERE id = ?'
  );

  db.exec('BEGIN');
  try {
    for (const item of normalizedItems) {
      if (item.categoryId !== undefined) {
        updateWithGroup.run(item.categoryId, item.subCategory || null, item.sortOrder, now, item.id);
      } else if (item.subCategory !== undefined) {
        updateSubAndOrder.run(item.subCategory || null, item.sortOrder, now, item.id);
      } else {
        updateOrderOnly.run(item.sortOrder, now, item.id);
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return c.json({ ok: true, updated: normalizedItems.length });
});

bookmarkRoutes.put('/:id', async (c) => {
  if (!isAuthenticated(c)) return c.json({ error: '请先解锁私密模式', code: 'UNAUTHORIZED' }, 401);

  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) return c.json({ error: '无效的书签 ID', code: 'BAD_REQUEST' }, 400);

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
    return c.json({ error: '标题、网址和分类为必填项', code: 'BAD_REQUEST' }, 400);
  }
  if (!isSafeHttpUrl(url)) {
    return c.json({ error: '网址仅支持 http:// 或 https:// 协议', code: 'INVALID_URL' }, 400);
  }
  if (!isSafeIconUrl(icon)) {
    return c.json({ error: '图标地址格式不合法', code: 'INVALID_ICON' }, 400);
  }

  const db = getDb();
  const existing = db.prepare('SELECT * FROM bookmarks WHERE id = ?').get(id) as unknown as BookmarkRow | undefined;
  if (!existing) return c.json({ error: '书签不存在', code: 'NOT_FOUND' }, 404);

  const catExists = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId);
  if (!catExists) {
    return c.json({ error: '所选分类不存在', code: 'INVALID_CATEGORY' }, 400);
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
  if (!icon && (updated.url !== existing.url || existing.icon)) {
    void fetchFaviconInBackground(updated.url);
  }

  return c.json({ ok: true, bookmark: serializeBookmark(updated) });
});

bookmarkRoutes.patch('/:id/pin', (c) => {
  if (!isAuthenticated(c)) return c.json({ error: '请先解锁私密模式', code: 'UNAUTHORIZED' }, 401);

  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) return c.json({ error: '无效的书签 ID', code: 'BAD_REQUEST' }, 400);

  const db = getDb();
  const existing = db.prepare('SELECT * FROM bookmarks WHERE id = ?').get(id) as unknown as BookmarkRow | undefined;
  if (!existing) return c.json({ error: '书签不存在', code: 'NOT_FOUND' }, 404);

  const nextPinned = existing.is_pinned === 1 ? 0 : 1;
  db.prepare('UPDATE bookmarks SET is_pinned = ?, updated_at = ? WHERE id = ?').run(nextPinned, Date.now(), id);

  const updated = db.prepare('SELECT * FROM bookmarks WHERE id = ?').get(id) as unknown as BookmarkRow;
  return c.json({ ok: true, bookmark: serializeBookmark(updated) });
});

bookmarkRoutes.delete('/:id', (c) => {
  if (!isAuthenticated(c)) return c.json({ error: '请先解锁私密模式', code: 'UNAUTHORIZED' }, 401);

  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) return c.json({ error: '无效的书签 ID', code: 'BAD_REQUEST' }, 400);

  const db = getDb();
  db.prepare('DELETE FROM bookmarks WHERE id = ?').run(id);
  return c.json({ ok: true, id });
});
