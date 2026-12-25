/**
 * 书签导入与导出引擎（零第三方依赖）
 * 支持 Netscape 浏览器书签 HTML、TickNav JSON 备份与 Markdown 清单的解析和序列化
 */
import type { BookmarkRow, CategoryRow } from './db.js';
import { parseFrontmatter, parseMarkdownBookmarksWithStats } from './import-md.js';
import { decodeHtmlEntities, isSafeHttpUrl, isSafeIconUrl } from './validation.js';

export interface TransferCategory {
  id?: string;
  title: string;
  icon: string;
  sortOrder?: number;
}

export interface TransferBookmark {
  title: string;
  url: string;
  desc: string;
  categoryTitle: string;
  categoryId?: string;
  subCategory: string;
  icon: string;
  isPinned: boolean;
  isPublic: boolean;
  sortOrder?: number;
}

export interface ParsedTransferData {
  categories: TransferCategory[];
  bookmarks: TransferBookmark[];
  skippedInvalid: number;
}

export interface JsonBackupPayload {
  version: number;
  exportedAt: string;
  categories: Array<{
    id: string;
    title: string;
    icon: string;
    sortOrder: number;
  }>;
  bookmarks: Array<{
    title: string;
    url: string;
    desc: string;
    categoryId: string;
    subCategory: string;
    icon: string;
    isPinned: boolean;
    isPublic: boolean;
    sortOrder: number;
  }>;
}

const ROOT_BOOKMARK_BAR_NAMES = new Set([
  'bookmarks bar',
  'bookmarks toolbar',
  'bookmarks menu',
  'other bookmarks',
  'favorites bar',
  'favourites bar',
  '书签栏',
  '收藏夹栏',
  '书签菜单',
  '其他书签',
  '移動書籤',
  '移动书签',
  'mobile bookmarks',
]);

const DEFAULT_IMPORT_CATEGORY = 'Imported';

/**
 * 解析 Chrome / Edge / Firefox / Safari 导出的 Netscape Bookmark HTML 文件
 * - 顶层「书签栏 / Bookmarks Bar」等系统容器自动解包
 * - 一级目录映射为主分类，更深层嵌套目录拼接为子分组（如 "Dev / Docs"）
 */
export function parseNetscapeHtml(html: string, defaultPublic = false): ParsedTransferData {
  const tokenRegex = /<h3\b[^>]*>([\s\S]*?)<\/h3>|<a\b([^>]*)>([\s\S]*?)<\/a>|<dl\b[^>]*>|<\/dl>/gi;
  const hrefRegex = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;

  const folderStack: string[] = [];
  let pendingFolder: string | null = null;
  let skippedInvalid = 0;

  const categorySet = new Set<string>();
  const categories: TransferCategory[] = [];
  const bookmarks: TransferBookmark[] = [];

  const ensureCategory = (title: string) => {
    const clean = title.trim() || DEFAULT_IMPORT_CATEGORY;
    if (!categorySet.has(clean)) {
      categorySet.add(clean);
      categories.push({ title: clean, icon: 'folder' });
    }
    return clean;
  };

  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(html)) !== null) {
    const token = match[0];
    const lower = token.slice(0, 4).toLowerCase();

    if (lower.startsWith('<h3')) {
      const rawTitle = match[1].replace(/<[^>]+>/g, '');
      pendingFolder = decodeHtmlEntities(rawTitle).trim() || null;
      continue;
    }

    if (lower.startsWith('<dl')) {
      if (pendingFolder) {
        folderStack.push(pendingFolder);
        pendingFolder = null;
      }
      continue;
    }

    if (lower.startsWith('</dl')) {
      if (folderStack.length > 0) {
        folderStack.pop();
      }
      pendingFolder = null;
      continue;
    }

    // 处理 <a> 书签条目
    const attrs = match[2] || '';
    const hrefMatch = attrs.match(hrefRegex);
    const rawHref = hrefMatch ? (hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? '') : '';
    const url = decodeHtmlEntities(rawHref).trim();
    if (!isSafeHttpUrl(url)) {
      skippedInvalid += 1;
      continue;
    }

    const rawLabel = (match[3] || '').replace(/<[^>]+>/g, '');
    const title = decodeHtmlEntities(rawLabel).trim() || url;

    // 过滤浏览器自带顶层书签栏容器
    const meaningfulFolders = folderStack.filter(
      (name, idx) => !(idx === 0 && ROOT_BOOKMARK_BAR_NAMES.has(name.toLowerCase()))
    );

    const categoryTitle = ensureCategory(meaningfulFolders[0] || DEFAULT_IMPORT_CATEGORY);
    const subCategory = meaningfulFolders.length > 1 ? meaningfulFolders.slice(1).join(' / ') : '';

    bookmarks.push({
      title,
      url,
      desc: '',
      categoryTitle,
      subCategory,
      icon: '',
      isPinned: false,
      isPublic: defaultPublic,
    });
  }

  return { categories, bookmarks, skippedInvalid };
}

/**
 * 校验并解析 TickNav JSON 备份文件
 */
export function parseJsonBackup(raw: string): ParsedTransferData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('INVALID_JSON');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('INVALID_JSON');
  }

  const obj = parsed as { categories?: unknown; bookmarks?: unknown };
  if (!Array.isArray(obj.categories) || !Array.isArray(obj.bookmarks)) {
    throw new Error('INVALID_JSON');
  }

  const categories: TransferCategory[] = [];
  const idToTitle = new Map<string, string>();
  const seenTitles = new Set<string>();

  for (let i = 0; i < obj.categories.length; i++) {
    const rawCat = obj.categories[i];
    if (!rawCat || typeof rawCat !== 'object') continue;
    const c = rawCat as { id?: unknown; title?: unknown; icon?: unknown; sortOrder?: unknown };
    const title = typeof c.title === 'string' ? c.title.trim() : '';
    if (!title) continue;
    const id = typeof c.id === 'string' && c.id.trim() ? c.id.trim() : undefined;
    const icon = typeof c.icon === 'string' && c.icon.trim() ? c.icon.trim() : 'folder';
    const sortOrder = typeof c.sortOrder === 'number' && Number.isFinite(c.sortOrder) ? c.sortOrder : i + 1;

    if (id) idToTitle.set(id, title);
    if (!seenTitles.has(title)) {
      seenTitles.add(title);
      categories.push({ id, title, icon, sortOrder });
    }
  }

  const bookmarks: TransferBookmark[] = [];
  let skippedInvalid = 0;

  for (let i = 0; i < obj.bookmarks.length; i++) {
    const rawBm = obj.bookmarks[i];
    if (!rawBm || typeof rawBm !== 'object') {
      skippedInvalid += 1;
      continue;
    }
    const b = rawBm as Record<string, unknown>;
    const title = typeof b.title === 'string' ? b.title.trim() : '';
    const url = typeof b.url === 'string' ? b.url.trim() : '';
    if (!title || !isSafeHttpUrl(url)) {
      skippedInvalid += 1;
      continue;
    }

    const rawIcon = typeof b.icon === 'string' ? b.icon.trim() : '';
    const icon = isSafeIconUrl(rawIcon) ? rawIcon : '';
    const categoryId = typeof b.categoryId === 'string' ? b.categoryId.trim() : '';
    const categoryTitle =
      (categoryId && idToTitle.get(categoryId)) ||
      (typeof b.categoryTitle === 'string' && b.categoryTitle.trim()) ||
      DEFAULT_IMPORT_CATEGORY;

    if (!seenTitles.has(categoryTitle)) {
      seenTitles.add(categoryTitle);
      categories.push({ title: categoryTitle, icon: 'folder' });
    }

    bookmarks.push({
      title,
      url,
      desc: typeof b.desc === 'string' ? b.desc.trim() : '',
      categoryId: categoryId || undefined,
      categoryTitle,
      subCategory: typeof b.subCategory === 'string' ? b.subCategory.trim() : '',
      icon,
      isPinned: Boolean(b.isPinned),
      isPublic: Boolean(b.isPublic),
      sortOrder: typeof b.sortOrder === 'number' && Number.isFinite(b.sortOrder) ? b.sortOrder : i + 1,
    });
  }

  return { categories, bookmarks, skippedInvalid };
}

/**
 * 解析 Markdown 导入文本
 * 支持三种形式：
 * 1. TickNav 导出的多分类 Markdown（含 <!-- ticknav-category: {"title":"...","icon":"..."} -->）
 * 2. 带 Frontmatter 的单分类 Markdown
 * 3. 普通 Markdown 链接列表（按 H2/H3 作为子分组）
 */
export function parseMarkdownBackup(raw: string, defaultPublic = false): ParsedTransferData {
  const markerRegex = /<!--\s*ticknav-category:\s*(\{[\s\S]*?\})\s*-->/g;
  const markers = Array.from(raw.matchAll(markerRegex));

  const categories: TransferCategory[] = [];
  const bookmarks: TransferBookmark[] = [];
  let skippedInvalid = 0;

  if (markers.length > 0) {
    for (let i = 0; i < markers.length; i++) {
      const m = markers[i];
      let meta: { id?: string; title?: string; icon?: string } = {};
      try {
        meta = JSON.parse(m[1]) as { id?: string; title?: string; icon?: string };
      } catch {
        continue;
      }
      const title = meta.title?.trim() || DEFAULT_IMPORT_CATEGORY;
      const icon = meta.icon?.trim() || 'folder';
      categories.push({ id: meta.id?.trim(), title, icon, sortOrder: i + 1 });

      const start = (m.index ?? 0) + m[0].length;
      const end = i + 1 < markers.length ? (markers[i + 1].index ?? raw.length) : raw.length;
      const sectionBody = raw.slice(start, end);
      const { items: parsedItems, skippedInvalid: sectionSkipped } = parseMarkdownBookmarksWithStats(sectionBody);
      skippedInvalid += sectionSkipped;

      for (let j = 0; j < parsedItems.length; j++) {
        const it = parsedItems[j];
        bookmarks.push({
          title: it.title,
          url: it.url,
          desc: it.desc || '',
          categoryId: meta.id?.trim(),
          categoryTitle: title,
          subCategory: it.subCategory || '',
          icon: it.icon || '',
          isPinned: it.isPinned,
          isPublic: it.isPublic || defaultPublic,
          sortOrder: j + 1,
        });
      }
    }
    return { categories, bookmarks, skippedInvalid };
  }

  // 回退到单分类 Frontmatter 或普通 Markdown 列表
  const { meta, body } = parseFrontmatter(raw);
  const { items: parsedItems, skippedInvalid: bodySkipped } = parseMarkdownBookmarksWithStats(body);
  skippedInvalid += bodySkipped;

  if (parsedItems.length === 0) {
    return { categories, bookmarks, skippedInvalid };
  }

  const categoryTitle = meta.title?.trim() || DEFAULT_IMPORT_CATEGORY;
  const categoryIcon = meta.icon?.trim() || 'folder';
  categories.push({ title: categoryTitle, icon: categoryIcon });

  for (let j = 0; j < parsedItems.length; j++) {
    const it = parsedItems[j];
    bookmarks.push({
      title: it.title,
      url: it.url,
      desc: it.desc || '',
      categoryTitle,
      subCategory: it.subCategory || '',
      icon: it.icon || '',
      isPinned: it.isPinned,
      isPublic: it.isPublic || defaultPublic,
      sortOrder: j + 1,
    });
  }

  return { categories, bookmarks, skippedInvalid };
}

/**
 * 序列化当前数据库内容为标准 TickNav JSON 备份
 */
export function serializeToJson(categories: CategoryRow[], bookmarks: BookmarkRow[]): JsonBackupPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    categories: categories.map((c) => ({
      id: c.id,
      title: c.title,
      icon: c.icon,
      sortOrder: c.sort_order,
    })),
    bookmarks: bookmarks.map((b) => ({
      title: b.title,
      url: b.url,
      desc: b.description || '',
      categoryId: b.category_id,
      subCategory: b.sub_category || '',
      icon: b.icon || '',
      isPinned: b.is_pinned === 1,
      isPublic: b.is_public === 1,
      sortOrder: b.sort_order,
    })),
  };
}

/**
 * 序列化当前数据库内容为可无损回导的 Markdown 备份文档
 */
export function serializeToMarkdown(categories: CategoryRow[], bookmarks: BookmarkRow[]): string {
  const lines: string[] = [];

  for (const cat of categories) {
    const catBookmarks = bookmarks.filter((b) => b.category_id === cat.id);
    lines.push(`<!-- ticknav-category: ${JSON.stringify({ id: cat.id, title: cat.title, icon: cat.icon })} -->`);
    lines.push(`# ${cat.title}`);
    lines.push('');

    // 按子分组顺序归类，保持原有排序
    const groupMap = new Map<string, BookmarkRow[]>();
    for (const bm of catBookmarks) {
      const sub = bm.sub_category || '';
      const arr = groupMap.get(sub) || [];
      arr.push(bm);
      groupMap.set(sub, arr);
    }

    for (const [subTitle, items] of groupMap.entries()) {
      if (subTitle) {
        lines.push(`## ${subTitle}`);
      }
      for (const bm of items) {
        const parts: string[] = [`- [${bm.title}](${bm.url})`];
        if (bm.description?.trim()) {
          parts.push(`- ${bm.description.trim()}`);
        }
        if (bm.is_pinned === 1) parts.push('{pinned}');
        if (bm.is_public === 1) parts.push('{public}');
        if (bm.icon?.trim()) parts.push(`{icon:${bm.icon.trim()}}`);
        lines.push(parts.join(' '));
      }
      lines.push('');
    }
  }

  return `${lines.join('\n').trim()}\n`;
}
