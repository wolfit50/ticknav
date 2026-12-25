/**
 * 分类路由：/api/categories/*
 * 负责分类创建、重命名、顺序调整与空分类删除
 */
import { Hono } from 'hono';
import { getDb, type CategoryRow } from '../db.js';
import { isAuthenticated } from '../auth.js';

export const categoryRoutes = new Hono();

categoryRoutes.post('/', async (c) => {
  if (!isAuthenticated(c)) return c.json({ error: '请先解锁私密模式', code: 'UNAUTHORIZED' }, 401);

  const body = await c.req.json<{ title?: string; icon?: string }>().catch(() => null);
  const title = body?.title?.trim();
  if (!title) return c.json({ error: '分类名称不能为空', code: 'BAD_REQUEST' }, 400);

  const db = getDb();
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM categories').get() as { m: number };
  const id = `cat-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const icon = body?.icon?.trim() || 'folder';
  const sortOrder = maxOrder.m + 1;

  db.prepare('INSERT INTO categories (id, title, icon, sort_order) VALUES (?, ?, ?, ?)').run(id, title, icon, sortOrder);
  return c.json({ ok: true, category: { id, title, icon, sortOrder } }, 201);
});

categoryRoutes.put('/:id', async (c) => {
  if (!isAuthenticated(c)) return c.json({ error: '请先解锁私密模式', code: 'UNAUTHORIZED' }, 401);

  const id = c.req.param('id').trim();
  const body = await c.req.json<{ title?: string; icon?: string }>().catch(() => null);
  const title = body?.title?.trim();
  if (!id || !title) return c.json({ error: '分类名称不能为空', code: 'BAD_REQUEST' }, 400);

  const db = getDb();
  const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(id) as unknown as CategoryRow | undefined;
  if (!existing) return c.json({ error: '分类不存在', code: 'NOT_FOUND' }, 404);

  const nextIcon = body?.icon?.trim() || existing.icon || 'folder';
  db.prepare('UPDATE categories SET title = ?, icon = ? WHERE id = ?').run(title, nextIcon, id);
  return c.json({ ok: true, category: { id, title, icon: nextIcon, sortOrder: existing.sort_order } });
});

categoryRoutes.patch('/:id/move', async (c) => {
  if (!isAuthenticated(c)) return c.json({ error: '请先解锁私密模式', code: 'UNAUTHORIZED' }, 401);

  const id = c.req.param('id').trim();
  const body = await c.req.json<{ direction?: 'up' | 'down' }>().catch(() => null);
  const dir = body?.direction;
  if (!id || (dir !== 'up' && dir !== 'down')) {
    return c.json({ error: '无效的移动方向', code: 'BAD_REQUEST' }, 400);
  }

  const db = getDb();
  const all = db
    .prepare('SELECT id, title, icon, sort_order FROM categories ORDER BY sort_order ASC, id ASC')
    .all() as unknown as CategoryRow[];

  const idx = all.findIndex((cat) => cat.id === id);
  if (idx === -1) return c.json({ error: '分类不存在', code: 'NOT_FOUND' }, 404);

  const targetIdx = dir === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= all.length) {
    return c.json({ ok: true });
  }

  const [moved] = all.splice(idx, 1);
  all.splice(targetIdx, 0, moved);

  const updateStmt = db.prepare('UPDATE categories SET sort_order = ? WHERE id = ?');
  db.exec('BEGIN');
  try {
    all.forEach((cat, i) => updateStmt.run(i + 1, cat.id));
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return c.json({ ok: true });
});

categoryRoutes.delete('/:id', (c) => {
  if (!isAuthenticated(c)) return c.json({ error: '请先解锁私密模式', code: 'UNAUTHORIZED' }, 401);

  const id = c.req.param('id').trim();
  if (!id) return c.json({ error: '无效的分类 ID', code: 'BAD_REQUEST' }, 400);

  const db = getDb();
  const cnt = db.prepare('SELECT COUNT(*) as c FROM bookmarks WHERE category_id = ?').get(id) as { c: number };
  if (cnt.c > 0) {
    return c.json({ error: `该分类下仍有 ${cnt.c} 个书签，请先移走或删除后再删分类`, code: 'CATEGORY_NOT_EMPTY' }, 400);
  }

  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  return c.json({ ok: true, id });
});
