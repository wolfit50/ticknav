/**
 * 数据库模块
 * 基于 Node 24 内置 node:sqlite，零外部数据库依赖，默认启用 WAL 与外键约束
 */
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { getDataDir } from './config.js';

export interface CategoryRow {
  id: string;
  title: string;
  icon: string;
  sort_order: number;
}

export interface BookmarkRow {
  id: number;
  title: string;
  url: string;
  description: string | null;
  category_id: string;
  sub_category: string | null;
  icon: string | null;
  is_pinned: number;
  is_public: number;
  sort_order: number;
  created_at: number;
  updated_at: number;
}

let dbInstance: DatabaseSync | null = null;
let currentDbPath: string | null = null;

export function getDbPath(): string {
  return path.join(getDataDir(), 'nav.db');
}

export function getFaviconDataDir(): string {
  return path.join(getDataDir(), 'favicons');
}

/**
 * 获取单例 SQLite 连接；若 DATA_DIR 发生变化（例如单元测试切换临时目录），自动重连
 */
export function getDb(): DatabaseSync {
  const targetPath = getDbPath();
  if (dbInstance && currentDbPath === targetPath) return dbInstance;

  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }

  const dataDir = getDataDir();
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(getFaviconDataDir(), { recursive: true });

  const db = new DatabaseSync(targetPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA cache_size = -2000;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT 'folder',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS bookmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      description TEXT,
      category_id TEXT NOT NULL,
      sub_category TEXT,
      icon TEXT,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      is_public INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_bookmarks_cat ON bookmarks(category_id, sort_order, id);
    CREATE INDEX IF NOT EXISTS idx_bookmarks_pinned ON bookmarks(is_pinned, sort_order);
    CREATE INDEX IF NOT EXISTS idx_bookmarks_public ON bookmarks(is_public);
  `);

  dbInstance = db;
  currentDbPath = targetPath;
  return db;
}

export function closeDb(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
    currentDbPath = null;
  }
}
