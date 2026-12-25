import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { navApi } from './api';
import { useToast } from './hooks/useToast';
import { useSettings } from './hooks/useSettings';
import { createTranslator, resolveLocale, translateApiError } from './i18n';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { BookmarkCard } from './components/BookmarkCard';
import { CategoryIcon } from './components/Icons';
import { BookmarkContextMenu, CategoryContextMenu, type BookmarkCtxState, type CategoryCtxState } from './components/ContextMenus';
import { UnlockModal, BookmarkEditModal, DeleteConfirmModal, CategoryEditModal, SettingsModal, AboutModal } from './components/Modals';
import { ToastStack } from './components/ToastStack';
import type {
  Bookmark,
  BookmarkFormPayload,
  BookmarkReorderItem,
  Category,
  ImportFormat,
  ImportMode,
  NavPayload,
  SiteConfig,
} from './types';

const CACHE_KEY = 'ticknav_snapshot_v1';

const DEFAULT_SITE_CONFIG: SiteConfig = {
  title: 'TickNav',
  subtitle: '',
  publicSubtitle: '',
  description: '',
  defaultLocale: 'auto',
  footerCopyright: '',
  footerCopyrightUrl: '',
  footerLinks: [{ label: 'GitHub', href: 'https://github.com/wolfit50/ticknav' }],
};

function readCachedNav(): NavPayload | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) return JSON.parse(raw) as NavPayload;
  } catch {}
  return null;
}

export const App: React.FC = () => {
  const initialCache = useMemo(() => readCachedNav(), []);
  const [authenticated, setAuthenticated] = useState<boolean>(initialCache?.authenticated ?? false);
  const [site, setSite] = useState<SiteConfig>(initialCache?.site ?? DEFAULT_SITE_CONFIG);
  const [categories, setCategories] = useState<Category[]>(initialCache?.categories ?? []);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(initialCache?.bookmarks ?? []);
  const [loading, setLoading] = useState<boolean>(!initialCache);

  const { settings, setSettings, cycleTheme } = useSettings();
  const { toasts, showToast, dismissToast } = useToast();

  const resolvedLocale = useMemo(
    () => resolveLocale(settings.locale, site.defaultLocale),
    [settings.locale, site.defaultLocale]
  );
  const t = useMemo(() => createTranslator(resolvedLocale), [resolvedLocale]);

  const effectiveSubtitle = site.subtitle || t('site.defaultSubtitle');
  const effectivePublicSubtitle = site.publicSubtitle || t('site.defaultPublicSubtitle');
  const effectiveDescription = site.description || t('site.defaultDescription', { title: site.title });

  const [keyword, setKeyword] = useState<string>('');
  const [activeCatId, setActiveCatId] = useState<string>('');
  const [showBackTop, setShowBackTop] = useState<boolean>(false);
  const [editMode, setEditMode] = useState<boolean>(false);
  const [importing, setImporting] = useState<boolean>(false);

  // 拖拽状态
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [dragOverId, setDragOverId] = useState<number | null>(null);

  // 弹窗与右键菜单状态
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [unlockError, setUnlockError] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingBookmark, setEditingBookmark] = useState<Bookmark | null>(null);
  const [formState, setFormState] = useState<BookmarkFormPayload>({
    title: '',
    url: '',
    desc: '',
    categoryId: '',
    subCategory: '',
    icon: '',
    isPinned: false,
    isPublic: false,
  });
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryIcon, setNewCategoryIcon] = useState('folder');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Bookmark | null>(null);
  const [ctxMenu, setCtxMenu] = useState<BookmarkCtxState | null>(null);
  const [catCtxMenu, setCatCtxMenu] = useState<CategoryCtxState | null>(null);

  const [editCatTarget, setEditCatTarget] = useState<Category | null>(null);
  const [editCatTitle, setEditCatTitle] = useState('');
  const [editCatIcon, setEditCatIcon] = useState('folder');

  const filterInputRef = useRef<HTMLInputElement>(null);
  const categoryNavRef = useRef<HTMLElement>(null);
  const scrollLockRef = useRef<{ catId: string; targetY: number; expiresAt: number } | null>(null);
  const initialHashHandledRef = useRef(false);
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => {
    document.documentElement.lang = resolvedLocale;
  }, [resolvedLocale]);

  const refreshNav = useCallback(async () => {
    try {
      const payload = await navApi.getNav();
      setAuthenticated(payload.authenticated);
      if (!payload.authenticated) setEditMode(false);
      if (payload.site) setSite(payload.site);
      setCategories(payload.categories);
      setBookmarks(payload.bookmarks);
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
      } catch {}
    } catch (err) {
      showToast(translateApiError(err, tRef.current, 'toast.loadFailed'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void refreshNav();
  }, [refreshNav]);

  useEffect(() => {
    document.title = authenticated ? site.title : `${site.title} - ${effectivePublicSubtitle}`;
  }, [authenticated, site.title, effectivePublicSubtitle]);

  const openCreateModal = useCallback(() => {
    setEditingBookmark(null);
    setNewCategoryName('');
    setNewCategoryIcon('folder');
    setFormState({
      title: '',
      url: '',
      desc: '',
      categoryId: categories[0]?.id || '',
      subCategory: '',
      icon: '',
      isPinned: false,
      isPublic: false,
    });
    setEditModalOpen(true);
  }, [categories]);

  const openEditModal = useCallback((item: Bookmark) => {
    setEditingBookmark(item);
    setNewCategoryName('');
    setNewCategoryIcon('folder');
    setFormState({
      title: item.title,
      url: item.url,
      desc: item.desc,
      categoryId: item.categoryId,
      subCategory: item.subCategory,
      icon: item.icon,
      isPinned: item.isPinned,
      isPublic: item.isPublic,
    });
    setEditModalOpen(true);
  }, []);

  // 全局快捷键监听
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      const inInput = tag === 'input' || tag === 'textarea' || tag === 'select';
      const anyModal = unlockOpen || settingsOpen || aboutOpen || editModalOpen || Boolean(deleteTarget) || Boolean(editCatTarget);

      if (e.key === 'Escape') {
        if (ctxMenu) setCtxMenu(null);
        else if (catCtxMenu) setCatCtxMenu(null);
        else if (editCatTarget) setEditCatTarget(null);
        else if (deleteTarget) setDeleteTarget(null);
        else if (editModalOpen) setEditModalOpen(false);
        else if (aboutOpen) setAboutOpen(false);
        else if (settingsOpen) setSettingsOpen(false);
        else if (unlockOpen) setUnlockOpen(false);
        else if (document.activeElement === filterInputRef.current) {
          setKeyword('');
          filterInputRef.current?.blur();
        }
        return;
      }

      if (inInput || anyModal) return;

      if (e.key === '/') {
        e.preventDefault();
        filterInputRef.current?.focus();
        filterInputRef.current?.select();
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setSettingsOpen(true);
      } else if ((e.key === 'l' || e.key === 'L') && !authenticated) {
        e.preventDefault();
        setUnlockError('');
        setPasswordInput('');
        setUnlockOpen(true);
      } else if ((e.key === 'n' || e.key === 'N') && authenticated) {
        e.preventDefault();
        openCreateModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authenticated, ctxMenu, catCtxMenu, editCatTarget, deleteTarget, editModalOpen, aboutOpen, settingsOpen, unlockOpen, openCreateModal]);

  useEffect(() => {
    if (!ctxMenu && !catCtxMenu) return;
    const close = () => {
      setCtxMenu(null);
      setCatCtxMenu(null);
    };
    window.addEventListener('click', close);
    window.addEventListener('scroll', close, { passive: true });
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('scroll', close);
    };
  }, [ctxMenu, catCtxMenu]);

  useEffect(() => {
    const onScroll = () => setShowBackTop(window.scrollY > 360);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const trimmedKeyword = keyword.trim().toLowerCase();

  const filteredBookmarks = useMemo(() => {
    if (!trimmedKeyword) return bookmarks;
    return bookmarks.filter((b) =>
      `${b.title} ${b.desc} ${b.url} ${b.subCategory}`.toLowerCase().includes(trimmedKeyword)
    );
  }, [bookmarks, trimmedKeyword]);

  const pinnedItems = useMemo(() => filteredBookmarks.filter((b) => b.isPinned), [filteredBookmarks]);

  const groupedCategories = useMemo(() => {
    return categories
      .map((cat) => {
        const items = filteredBookmarks.filter((b) => b.categoryId === cat.id);
        const subMap = new Map<string, Bookmark[]>();
        for (const bm of items) {
          const key = bm.subCategory || '';
          const arr = subMap.get(key) || [];
          arr.push(bm);
          subMap.set(key, arr);
        }
        const groups = Array.from(subMap.entries()).map(([subCategoryTitle, groupItems]) => ({
          subCategoryTitle,
          items: groupItems,
        }));
        return { ...cat, count: items.length, groups };
      })
      .filter((c) => c.count > 0 || (authenticated && !trimmedKeyword));
  }, [categories, filteredBookmarks, authenticated, trimmedKeyword]);

  const subCategorySuggestions = useMemo(() => {
    if (!formState.categoryId || formState.categoryId === '__new__') return [];
    const set = new Set<string>();
    for (const b of bookmarks) {
      if (b.categoryId === formState.categoryId && b.subCategory) set.add(b.subCategory);
    }
    return Array.from(set);
  }, [bookmarks, formState.categoryId]);

  const getStickyScrollOffset = useCallback(() => {
    const navHeight = categoryNavRef.current?.offsetHeight ?? 46;
    // 吸顶位置 16px + 导航栏自身高度 + 18px 视觉呼吸间距
    return 16 + navHeight + 18;
  }, []);

  const scrollToCategory = useCallback((catId: string, behavior: ScrollBehavior = 'smooth') => {
    const section = document.getElementById(`category-${catId}`);
    if (!section) return;

    const offset = getStickyScrollOffset();
    const rawTargetY = section.getBoundingClientRect().top + window.scrollY - offset;
    const maxScrollY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const clampedTargetY = Math.max(0, Math.min(maxScrollY, Math.round(rawTargetY)));

    setActiveCatId(catId);
    scrollLockRef.current = {
      catId,
      targetY: clampedTargetY,
      expiresAt: Date.now() + (behavior === 'smooth' ? 900 : 150),
    };

    if (window.location.hash !== `#category-${catId}`) {
      window.history.replaceState(null, '', `#category-${catId}`);
    }

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: clampedTargetY,
      behavior: prefersReduced ? 'auto' : behavior,
    });
  }, [getStickyScrollOffset]);

  const handleSelectCategory = useCallback((e: React.MouseEvent<HTMLAnchorElement>, catId: string) => {
    e.preventDefault();
    scrollToCategory(catId, 'smooth');
  }, [scrollToCategory]);

  // 首次带 #category-xxx 哈希加载完数据后，自动精准定位到目标分类
  useEffect(() => {
    if (loading || initialHashHandledRef.current || !groupedCategories.length) return;
    initialHashHandledRef.current = true;
    const hash = window.location.hash;
    if (!hash.startsWith('#category-')) return;
    const targetId = decodeURIComponent(hash.slice('#category-'.length));
    if (groupedCategories.some((c) => c.id === targetId)) {
      window.requestAnimationFrame(() => scrollToCategory(targetId, 'auto'));
    }
  }, [loading, groupedCategories, scrollToCategory]);

  useEffect(() => {
    if (!groupedCategories.length) return;
    if (!activeCatId || !groupedCategories.some((c) => c.id === activeCatId)) {
      setActiveCatId(groupedCategories[0].id);
    }

    let rafId = 0;
    const releaseScrollLock = () => {
      scrollLockRef.current = null;
    };

    const updateActiveCategory = () => {
      rafId = 0;
      const lock = scrollLockRef.current;
      if (lock) {
        const stillInFlight = Date.now() < lock.expiresAt;
        const nearLockedTarget = Math.abs(window.scrollY - lock.targetY) <= 12;
        if (stillInFlight || nearLockedTarget) {
          setActiveCatId((prev) => (prev === lock.catId ? prev : lock.catId));
          return;
        }
        scrollLockRef.current = null;
      }

      const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-category-section]'));
      if (!sections.length) return;

      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8;
      if (atBottom) {
        const lastId = sections[sections.length - 1].id.replace('category-', '');
        setActiveCatId((prev) => (prev === lastId ? prev : lastId));
        return;
      }

      const threshold = getStickyScrollOffset() + 16;

      let currentId = sections[0].id.replace('category-', '');
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= threshold) {
          currentId = section.id.replace('category-', '');
        } else {
          break;
        }
      }
      setActiveCatId((prev) => (prev === currentId ? prev : currentId));
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateActiveCategory);
    };

    const onKeyScroll = (e: KeyboardEvent) => {
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key)) {
        releaseScrollLock();
      }
    };

    updateActiveCategory();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    window.addEventListener('wheel', releaseScrollLock, { passive: true });
    window.addEventListener('touchstart', releaseScrollLock, { passive: true });
    window.addEventListener('keydown', onKeyScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('wheel', releaseScrollLock);
      window.removeEventListener('touchstart', releaseScrollLock);
      window.removeEventListener('keydown', onKeyScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [groupedCategories, getStickyScrollOffset]);

  // 窄屏/移动端滚动时，将当前激活分类胶囊自动居中对齐
  useEffect(() => {
    const navEl = categoryNavRef.current;
    if (!navEl || !activeCatId) return;
    if (navEl.scrollWidth <= navEl.clientWidth) return;

    const pills = navEl.querySelectorAll<HTMLElement>('[data-nav-cat]');
    let activePill: HTMLElement | null = null;
    for (const pill of pills) {
      if (pill.dataset.navCat === activeCatId) {
        activePill = pill;
        break;
      }
    }
    if (!activePill) return;

    const navRect = navEl.getBoundingClientRect();
    const pillRect = activePill.getBoundingClientRect();
    const pillLeftInNav = pillRect.left - navRect.left + navEl.scrollLeft;
    const maxScroll = navEl.scrollWidth - navEl.clientWidth;
    const targetLeft = pillLeftInNav - (navEl.clientWidth - pillRect.width) / 2;
    const clampedLeft = Math.max(0, Math.min(maxScroll, targetLeft));
    navEl.scrollTo({ left: clampedLeft, behavior: 'smooth' });
  }, [activeCatId, groupedCategories]);

  const handleToggleEditMode = useCallback(() => {
    setEditMode((prev) => {
      const next = !prev;
      showToast(next ? t('toast.editModeEnabled') : t('toast.editModeDisabled'), 'info');
      return next;
    });
  }, [showToast, t]);

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordInput.trim() || unlocking) return;
    setUnlocking(true);
    setUnlockError('');
    try {
      await navApi.login(passwordInput);
      setUnlockOpen(false);
      setPasswordInput('');
      await refreshNav();
      showToast(t('toast.unlocked'), 'success');
    } catch (err) {
      setUnlockError(translateApiError(err, t, 'toast.passwordVerifyFailed'));
    } finally {
      setUnlocking(false);
    }
  };

  const handleLogout = async () => {
    try {
      await navApi.logout();
      setEditMode(false);
      await refreshNav();
      showToast(t('toast.locked'), 'info');
    } catch {
      showToast(t('toast.logoutFailed'), 'error');
    }
  };

  const handleSaveBookmark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      let targetCategoryId = formState.categoryId;
      if (targetCategoryId === '__new__') {
        const name = newCategoryName.trim();
        if (!name) {
          showToast(t('toast.newCategoryRequired'), 'error');
          setSaving(false);
          return;
        }
        const createdCat = await navApi.createCategory(name, newCategoryIcon);
        targetCategoryId = createdCat.category.id;
      }

      const payload: BookmarkFormPayload = { ...formState, categoryId: targetCategoryId };
      if (editingBookmark) {
        await navApi.updateBookmark(editingBookmark.id, payload);
        showToast(t('toast.bookmarkUpdated'), 'success');
      } else {
        await navApi.createBookmark(payload);
        showToast(t('toast.bookmarkCreated'), 'success');
      }
      setEditModalOpen(false);
      await refreshNav();
    } catch (err) {
      showToast(translateApiError(err, t, 'toast.saveFailed'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = useCallback(async (item: Bookmark) => {
    try {
      const res = await navApi.togglePin(item.id);
      setBookmarks((prev) => prev.map((b) => (b.id === item.id ? res.bookmark : b)));
      showToast(res.bookmark.isPinned ? t('toast.pinned') : t('toast.unpinned'), 'success');
    } catch (err) {
      showToast(translateApiError(err, t, 'toast.actionFailed'), 'error');
    }
  }, [showToast, t]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    try {
      await navApi.deleteBookmark(target.id);
      setBookmarks((prev) => prev.filter((b) => b.id !== target.id));
      showToast(t('toast.bookmarkDeleted', { title: target.title }), 'success');
    } catch (err) {
      showToast(translateApiError(err, t, 'toast.deleteFailed'), 'error');
    }
  };

  const handleEditCategorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCatTarget || !editCatTitle.trim()) return;
    try {
      await navApi.renameCategory(editCatTarget.id, editCatTitle.trim(), editCatIcon);
      setEditCatTarget(null);
      await refreshNav();
      showToast(t('toast.categoryUpdated'), 'success');
    } catch (err) {
      showToast(translateApiError(err, t, 'toast.saveFailed'), 'error');
    }
  };

  const handleMoveCategory = async (cat: Category, dir: 'up' | 'down') => {
    try {
      await navApi.moveCategory(cat.id, dir);
      await refreshNav();
      showToast(dir === 'up' ? t('toast.categoryMovedUp') : t('toast.categoryMovedDown'), 'success');
    } catch (err) {
      showToast(translateApiError(err, t, 'toast.moveFailed'), 'error');
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    try {
      await navApi.deleteCategory(cat.id);
      await refreshNav();
      showToast(t('toast.categoryDeleted', { title: cat.title }), 'success');
    } catch (err) {
      showToast(translateApiError(err, t, 'toast.deleteFailed'), 'error');
    }
  };

  // 将某书签移动到目标位置（支持跨子分组/跨分类，乐观更新并在失败时回滚）
  const persistBookmarkOrder = useCallback(async (sourceId: number, targetId: number) => {
    if (sourceId === targetId) return;
    const prevSnapshot = bookmarks;
    const source = prevSnapshot.find((b) => b.id === sourceId);
    const target = prevSnapshot.find((b) => b.id === targetId);
    if (!source || !target) return;

    const updatedSource: Bookmark = {
      ...source,
      categoryId: target.categoryId,
      subCategory: target.subCategory,
    };

    const nextList = prevSnapshot.filter((b) => b.id !== sourceId);
    const targetIdx = nextList.findIndex((b) => b.id === targetId);
    const insertIdx = prevSnapshot.findIndex((b) => b.id === sourceId) < prevSnapshot.findIndex((b) => b.id === targetId)
      ? targetIdx + 1
      : targetIdx;
    nextList.splice(insertIdx, 0, updatedSource);

    // 重新计算受影响分类的 sortOrder（按分组顺序稳定编号）
    const affectedCats = new Set([source.categoryId, target.categoryId]);
    const orderMap = new Map<number, number>();
    const reorderItems: BookmarkReorderItem[] = [];

    for (const catId of affectedCats) {
      const catItems = nextList.filter((b) => b.categoryId === catId);
      catItems.forEach((bm, idx) => {
        const nextOrder = idx + 1;
        orderMap.set(bm.id, nextOrder);
        reorderItems.push({
          id: bm.id,
          categoryId: bm.categoryId,
          subCategory: bm.subCategory,
          sortOrder: nextOrder,
        });
      });
    }

    const optimistic = nextList.map((b) =>
      orderMap.has(b.id) ? { ...b, sortOrder: orderMap.get(b.id)! } : b
    );
    setBookmarks(optimistic);

    try {
      await navApi.reorderBookmarks(reorderItems);
      showToast(t('toast.reorderSaved'), 'success');
    } catch {
      setBookmarks(prevSnapshot);
      showToast(t('toast.reorderFailed'), 'error');
    }
  }, [bookmarks, showToast, t]);

  const handleMoveBookmark = useCallback((item: Bookmark, direction: 'up' | 'down') => {
    const groupItems = bookmarks.filter(
      (b) => b.categoryId === item.categoryId && b.subCategory === item.subCategory
    );
    const idx = groupItems.findIndex((b) => b.id === item.id);
    if (idx === -1) return;
    const neighbor = direction === 'up' ? groupItems[idx - 1] : groupItems[idx + 1];
    if (!neighbor) return;
    void persistBookmarkOrder(item.id, neighbor.id);
  }, [bookmarks, persistBookmarkOrder]);

  const handleDragStart = useCallback((e: React.DragEvent, item: Bookmark) => {
    setDraggingId(item.id);
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(item.id));
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, item: Bookmark) => {
    e.preventDefault();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'move';
    }
    if (draggingId !== null && draggingId !== item.id) {
      setDragOverId(item.id);
    }
  }, [draggingId]);

  const handleDragLeave = useCallback(() => {
    setDragOverId(null);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent, target: Bookmark) => {
    e.preventDefault();
    const fallbackId = Number(e.dataTransfer?.getData('text/plain'));
    const srcId = draggingId ?? (Number.isInteger(fallbackId) && fallbackId > 0 ? fallbackId : null);
    setDraggingId(null);
    setDragOverId(null);
    if (srcId !== null && srcId !== target.id) {
      void persistBookmarkOrder(srcId, target.id);
    }
  }, [draggingId, persistBookmarkOrder]);

  const handleDragEnd = useCallback(() => {
    setDraggingId(null);
    setDragOverId(null);
  }, []);

  const handleExport = useCallback(async (format: 'json' | 'markdown') => {
    try {
      const { blob, filename } = await navApi.exportData(format);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      showToast(t('transfer.exportSuccess'), 'success');
    } catch (err) {
      showToast(translateApiError(err, t, 'toast.actionFailed'), 'error');
    }
  }, [showToast, t]);

  const handleImport = useCallback(async (
    format: ImportFormat,
    content: string,
    mode: ImportMode,
    defaultPublic: boolean
  ) => {
    setImporting(true);
    try {
      const res = await navApi.importData({ format, content, mode, defaultPublic });
      await refreshNav();
      showToast(
        t('transfer.importSuccess', {
          cats: res.stats.categoriesAdded,
          bms: res.stats.bookmarksAdded,
          dups: res.stats.skippedDuplicates,
          invalid: res.stats.skippedInvalid,
        }),
        'success'
      );
    } catch (err) {
      showToast(translateApiError(err, t, 'toast.actionFailed'), 'error');
    } finally {
      setImporting(false);
    }
  }, [refreshNav, showToast, t]);

  const handleCardContextMenu = useCallback((e: React.MouseEvent, item: Bookmark) => {
    e.preventDefault();
    setCatCtxMenu(null);
    const x = Math.min(e.clientX, window.innerWidth - 202);
    const y = Math.min(e.clientY, window.innerHeight - 242);
    setCtxMenu({ x: Math.max(8, x), y: Math.max(8, y), item });
  }, []);

  const handleCategoryContextMenu = useCallback(
    (e: React.MouseEvent, cat: Category, count: number, idx: number, total: number) => {
      e.preventDefault();
      setCtxMenu(null);
      const x = Math.min(e.clientX, window.innerWidth - 192);
      const y = Math.min(e.clientY, window.innerHeight - 202);
      setCatCtxMenu({ x: Math.max(8, x), y: Math.max(8, y), cat, count, idx, total });
    },
    []
  );

  return (
    <div className="app-container">
      <Header
        title={site.title}
        subtitle={authenticated ? effectiveSubtitle : effectivePublicSubtitle}
        authenticated={authenticated}
        editMode={editMode}
        keyword={keyword}
        onKeywordChange={setKeyword}
        filterInputRef={filterInputRef}
        themeMode={settings.themeMode}
        onCycleTheme={cycleTheme}
        onToggleEditMode={handleToggleEditMode}
        onOpenCreate={openCreateModal}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenUnlock={() => {
          setUnlockError('');
          setPasswordInput('');
          setUnlockOpen(true);
        }}
        onLogout={handleLogout}
        t={t}
      />

      {settings.showPinned && pinnedItems.length > 0 && (
        <section className="pinned-section" id="section-pinned">
          <div className="category-header">
            <div className="category-title-group">
              <span className="category-title-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 17v5" />
                  <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
                </svg>
              </span>
              <h2 className="category-title">{t('section.pinned')}</h2>
            </div>
          </div>
          <div className="cards-grid">
            {pinnedItems.map((item) => (
              <BookmarkCard
                key={`pin-${item.id}`}
                item={item}
                openInNewTab={settings.openInNewTab}
                canManage={authenticated}
                editMode={editMode}
                isPinnedSection
                onContextMenu={handleCardContextMenu}
                onTogglePin={(bm) => void handleTogglePin(bm)}
                onEdit={openEditModal}
                onDelete={setDeleteTarget}
                t={t}
              />
            ))}
          </div>
        </section>
      )}

      {groupedCategories.length > 0 && (
        <nav ref={categoryNavRef} className="category-nav-sticky" aria-label={t('nav.categoryAriaLabel')}>
          {groupedCategories.map((cat) => (
            <a
              key={cat.id}
              href={`#category-${cat.id}`}
              data-nav-cat={cat.id}
              className={`nav-pill-item ${activeCatId === cat.id ? 'active' : ''}`}
              onClick={(e) => handleSelectCategory(e, cat.id)}
            >
              <span className="nav-pill-icon" aria-hidden="true">
                <CategoryIcon name={cat.icon} size={13} />
              </span>
              <span>{cat.title}</span>
            </a>
          ))}
        </nav>
      )}

      <main id="main-content">
        {loading ? (
          <div className="filter-empty-state show">{t('state.loading')}</div>
        ) : groupedCategories.length === 0 ? (
          <div className="filter-empty-state show">
            <p style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: 6 }}>
              {t('state.emptyTitle')}
            </p>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              {t('state.emptyHint')}
            </p>
          </div>
        ) : (
          groupedCategories.map((cat, catIdx) => (
            <section key={cat.id} id={`category-${cat.id}`} className="category-section" data-category-section>
              <div
                className="category-header"
                onContextMenu={
                  authenticated
                    ? (e) => handleCategoryContextMenu(e, cat, cat.count, catIdx, groupedCategories.length)
                    : undefined
                }
                title={authenticated ? t('category.manageTooltip') : undefined}
              >
                <div className="category-title-group" style={authenticated ? { cursor: 'context-menu' } : undefined}>
                  <span className="category-title-icon">
                    <CategoryIcon name={cat.icon} size={18} />
                  </span>
                  <h2 className="category-title">{cat.title}</h2>
                </div>

                {authenticated && editMode && (
                  <div className="category-inline-actions">
                    <button
                      type="button"
                      className="card-action-btn"
                      disabled={catIdx === 0}
                      title={t('category.moveUp')}
                      aria-label={t('category.moveUp')}
                      onClick={() => void handleMoveCategory(cat, 'up')}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="18 15 12 9 6 15" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      className="card-action-btn"
                      disabled={catIdx === groupedCategories.length - 1}
                      title={t('category.moveDown')}
                      aria-label={t('category.moveDown')}
                      onClick={() => void handleMoveCategory(cat, 'down')}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      className="card-action-btn"
                      title={t('category.edit')}
                      aria-label={t('category.edit')}
                      onClick={() => {
                        setEditCatTarget(cat);
                        setEditCatTitle(cat.title);
                        setEditCatIcon(cat.icon || 'folder');
                      }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 20h9" />
                        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      className="card-action-btn card-action-btn--danger"
                      disabled={cat.count > 0}
                      title={cat.count > 0 ? t('category.deleteNonEmptyHint') : t('category.deleteEmpty')}
                      aria-label={cat.count > 0 ? t('category.deleteNonEmpty') : t('category.deleteEmpty')}
                      onClick={() => void handleDeleteCategory(cat)}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                      </svg>
                    </button>
                  </div>
                )}
              </div>

              {cat.count === 0 && (
                <p style={{ fontSize: '0.84rem', color: 'var(--text-faint)', padding: '6px 2px' }}>
                  {t('state.emptyCategoryHint')}
                </p>
              )}

              {cat.groups.map((group, idx) => (
                <div key={`${cat.id}-${group.subCategoryTitle || idx}`} className="subcategory-block">
                  {group.subCategoryTitle && (
                    <h3 className="subcategory-heading">
                      <span>{group.subCategoryTitle}</span>
                    </h3>
                  )}
                  <div className="cards-grid">
                    {group.items.map((item, itemIdx) => (
                      <BookmarkCard
                        key={item.id}
                        item={item}
                        openInNewTab={settings.openInNewTab}
                        canManage={authenticated}
                        editMode={editMode}
                        canMoveUp={itemIdx > 0}
                        canMoveDown={itemIdx < group.items.length - 1}
                        isDragging={draggingId === item.id}
                        isDragOver={dragOverId === item.id}
                        onContextMenu={handleCardContextMenu}
                        onTogglePin={(bm) => void handleTogglePin(bm)}
                        onEdit={openEditModal}
                        onDelete={setDeleteTarget}
                        onMove={handleMoveBookmark}
                        onDragStart={handleDragStart}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        onDragEnd={handleDragEnd}
                        t={t}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </section>
          ))
        )}
      </main>

      <Footer site={site} onOpenAbout={() => setAboutOpen(true)} t={t} />

      {showBackTop && (
        <button
          type="button"
          className="back-to-top-btn"
          aria-label={t('action.backToTop')}
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="18 15 12 9 6 15" />
          </svg>
        </button>
      )}

      <BookmarkContextMenu
        state={ctxMenu}
        onClose={() => setCtxMenu(null)}
        onCopyUrl={(url) => {
          void navigator.clipboard?.writeText(url);
          showToast(t('toast.copiedUrl'), 'success');
        }}
        onTogglePin={(item) => void handleTogglePin(item)}
        onEdit={openEditModal}
        onDelete={setDeleteTarget}
        t={t}
      />

      <CategoryContextMenu
        state={catCtxMenu}
        onClose={() => setCatCtxMenu(null)}
        onEdit={(c) => {
          setEditCatTarget(c);
          setEditCatTitle(c.title);
          setEditCatIcon(c.icon || 'folder');
        }}
        onMove={(c, dir) => void handleMoveCategory(c, dir)}
        onDelete={(c) => void handleDeleteCategory(c)}
        t={t}
      />

      <UnlockModal
        open={unlockOpen}
        password={passwordInput}
        error={unlockError}
        submitting={unlocking}
        onPasswordChange={setPasswordInput}
        onClose={() => setUnlockOpen(false)}
        onSubmit={handleUnlockSubmit}
        t={t}
      />

      <BookmarkEditModal
        open={editModalOpen}
        isEditing={Boolean(editingBookmark)}
        saving={saving}
        cachedIconUrl={
          editingBookmark && editingBookmark.iconUrl && editingBookmark.iconUrl !== editingBookmark.icon
            ? editingBookmark.iconUrl
            : null
        }
        formState={formState}
        categories={categories}
        subCategorySuggestions={subCategorySuggestions}
        newCategoryName={newCategoryName}
        newCategoryIcon={newCategoryIcon}
        onFormChange={setFormState}
        onNewCategoryNameChange={setNewCategoryName}
        onNewCategoryIconChange={setNewCategoryIcon}
        onClose={() => setEditModalOpen(false)}
        onSubmit={handleSaveBookmark}
        t={t}
      />

      <DeleteConfirmModal
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        t={t}
      />

      <CategoryEditModal
        target={editCatTarget}
        title={editCatTitle}
        icon={editCatIcon}
        onTitleChange={setEditCatTitle}
        onIconChange={setEditCatIcon}
        onClose={() => setEditCatTarget(null)}
        onSubmit={handleEditCategorySubmit}
        t={t}
      />

      <SettingsModal
        open={settingsOpen}
        authenticated={authenticated}
        settings={settings}
        importing={importing}
        onSettingsChange={setSettings}
        onExport={(fmt) => void handleExport(fmt)}
        onImport={handleImport}
        onInvalidFile={() => showToast(t('transfer.unsupportedFile'), 'error')}
        onClose={() => setSettingsOpen(false)}
        t={t}
      />

      <AboutModal
        open={aboutOpen}
        site={site}
        description={effectiveDescription}
        publicSubtitle={effectivePublicSubtitle}
        authenticated={authenticated}
        bookmarkCount={bookmarks.length}
        categoryCount={categories.length}
        onClose={() => setAboutOpen(false)}
        t={t}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} t={t} />
    </div>
  );
};

export default App;
