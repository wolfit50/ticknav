import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { navApi } from './api';
import { useToast } from './hooks/useToast';
import { useSettings } from './hooks/useSettings';
import { useCategoryScrollSpy } from './hooks/useCategoryScrollSpy';
import { useBookmarkReorder } from './hooks/useBookmarkReorder';
import { createTranslator, resolveLocale, translateApiError, type ResolvedLocale } from './i18n';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { BookmarkCard } from './components/BookmarkCard';
import { CategoryIcon } from './components/Icons';
import { CategorySection, type GroupedCategory } from './components/CategorySection';
import {
  BookmarkContextMenu,
  CategoryContextMenu,
  type BookmarkCtxState,
  type CategoryCtxState,
} from './components/ContextMenus';
import { ConfirmDialog } from './components/ui/ConfirmDialog';
import { ToastStack } from './components/ui/ToastStack';
import { UnlockModal } from './components/modals/UnlockModal';
import { BookmarkEditModal, type NewCategoryDraft } from './components/modals/BookmarkEditModal';
import { CategoryEditModal } from './components/modals/CategoryEditModal';
import { SettingsModal } from './components/modals/SettingsModal';
import { AboutModal } from './components/modals/AboutModal';
import type {
  Bookmark,
  BookmarkFormPayload,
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

type ActiveModal =
  | null
  | { type: 'unlock' }
  | { type: 'settings' }
  | { type: 'about' }
  | { type: 'bookmark'; bookmark: Bookmark | null }
  | { type: 'delete'; bookmark: Bookmark }
  | { type: 'category'; category: Category };

function readCachedNav(): NavPayload | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NavPayload;
    // 仅允许读取公开态快照，避免私密书签在会话失效或共享设备上残留
    if (parsed?.authenticated) {
      localStorage.removeItem(CACHE_KEY);
      return null;
    }
    return parsed;
  } catch {}
  return null;
}

export interface AppProps {
  initialData?: NavPayload;
  initialLocale?: ResolvedLocale;
}

export const App: React.FC<AppProps> = ({ initialData, initialLocale }) => {
  const initialCache = useMemo(() => (initialData ? null : readCachedNav()), [initialData]);
  const bootstrapData = initialData ?? initialCache;
  const [authenticated, setAuthenticated] = useState<boolean>(bootstrapData?.authenticated ?? false);
  const [site, setSite] = useState<SiteConfig>(bootstrapData?.site ?? DEFAULT_SITE_CONFIG);
  const [categories, setCategories] = useState<Category[]>(bootstrapData?.categories ?? []);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(bootstrapData?.bookmarks ?? []);
  const [loading, setLoading] = useState<boolean>(!bootstrapData);
  const [clientReady, setClientReady] = useState<boolean>(false);

  const { settings, setSettings, cycleTheme } = useSettings();
  const { toasts, showToast, dismissToast } = useToast();

  useEffect(() => {
    setClientReady(true);
  }, []);

  const resolvedLocale = useMemo(
    () =>
      !clientReady && initialLocale
        ? initialLocale
        : resolveLocale(settings.locale, site.defaultLocale, initialLocale),
    [clientReady, initialLocale, settings.locale, site.defaultLocale]
  );
  const t = useMemo(() => createTranslator(resolvedLocale), [resolvedLocale]);

  const effectiveSubtitle = site.subtitle || t('site.defaultSubtitle');
  const effectivePublicSubtitle = site.publicSubtitle || t('site.defaultPublicSubtitle');
  const effectiveDescription = site.description || t('site.defaultDescription', { title: site.title });

  const [keyword, setKeyword] = useState<string>('');
  const [editMode, setEditMode] = useState<boolean>(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [unlockError, setUnlockError] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);

  const [ctxMenu, setCtxMenu] = useState<BookmarkCtxState | null>(null);
  const [catCtxMenu, setCatCtxMenu] = useState<CategoryCtxState | null>(null);

  const filterInputRef = useRef<HTMLInputElement>(null);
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
        if (payload.authenticated) {
          localStorage.removeItem(CACHE_KEY);
        } else {
          localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
        }
      } catch {}
    } catch (err) {
      showToast(translateApiError(err, tRef.current, 'toast.loadFailed'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    // 已有 SSR 首屏数据时无需重复请求 /api/nav
    if (initialData) return;
    void refreshNav();
  }, [initialData, refreshNav]);

  useEffect(() => {
    document.title = authenticated ? site.title : `${site.title} - ${effectivePublicSubtitle}`;
  }, [authenticated, site.title, effectivePublicSubtitle]);

  const openUnlockModal = useCallback(() => {
    setUnlockError('');
    setActiveModal({ type: 'unlock' });
  }, []);

  const openCreateModal = useCallback(() => {
    setActiveModal({ type: 'bookmark', bookmark: null });
  }, []);

  const openEditModal = useCallback((item: Bookmark) => {
    setActiveModal({ type: 'bookmark', bookmark: item });
  }, []);

  // 全局快捷键监听
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      const inInput = tag === 'input' || tag === 'textarea' || tag === 'select';

      if (e.key === 'Escape') {
        if (ctxMenu) setCtxMenu(null);
        else if (catCtxMenu) setCatCtxMenu(null);
        else if (activeModal) setActiveModal(null);
        else if (document.activeElement === filterInputRef.current) {
          setKeyword('');
          filterInputRef.current?.blur();
        }
        return;
      }

      if (inInput || activeModal) return;

      if (e.key === '/') {
        e.preventDefault();
        filterInputRef.current?.focus();
        filterInputRef.current?.select();
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setActiveModal({ type: 'settings' });
      } else if ((e.key === 'l' || e.key === 'L') && !authenticated) {
        e.preventDefault();
        openUnlockModal();
      } else if ((e.key === 'n' || e.key === 'N') && authenticated) {
        e.preventDefault();
        openCreateModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authenticated, ctxMenu, catCtxMenu, activeModal, openUnlockModal, openCreateModal]);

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

  const trimmedKeyword = keyword.trim().toLowerCase();

  const filteredBookmarks = useMemo(() => {
    if (!trimmedKeyword) return bookmarks;
    return bookmarks.filter((b) =>
      `${b.title} ${b.desc} ${b.url} ${b.subCategory}`.toLowerCase().includes(trimmedKeyword)
    );
  }, [bookmarks, trimmedKeyword]);

  const pinnedItems = useMemo(
    () => filteredBookmarks.filter((b) => b.isPinned),
    [filteredBookmarks]
  );

  const groupedCategories = useMemo<GroupedCategory[]>(() => {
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

  const { activeCatId, showBackTop, categoryNavRef, handleSelectCategory } = useCategoryScrollSpy(
    groupedCategories,
    loading
  );

  const {
    draggingId,
    dragOverId,
    handleMoveBookmark,
    handleDragStart,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleDragEnd,
  } = useBookmarkReorder(bookmarks, setBookmarks, showToast, t);

  const handleToggleEditMode = useCallback(() => {
    setEditMode((prev) => {
      const next = !prev;
      showToast(next ? t('toast.editModeEnabled') : t('toast.editModeDisabled'), 'info');
      return next;
    });
  }, [showToast, t]);

  const handleUnlockSubmit = async (password: string) => {
    if (unlocking) return;
    setUnlocking(true);
    setUnlockError('');
    try {
      await navApi.login(password);
      setActiveModal(null);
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
      localStorage.removeItem(CACHE_KEY);
    } catch {}
    try {
      await navApi.logout();
      setEditMode(false);
      await refreshNav();
      showToast(t('toast.locked'), 'info');
    } catch {
      showToast(t('toast.logoutFailed'), 'error');
    }
  };

  const handleSaveBookmark = async (
    formPayload: BookmarkFormPayload,
    newCategory?: NewCategoryDraft
  ) => {
    if (saving) return;
    const editingBookmark = activeModal?.type === 'bookmark' ? activeModal.bookmark : null;
    setSaving(true);
    try {
      let targetCategoryId = formPayload.categoryId;
      if (targetCategoryId === '__new__') {
        const name = newCategory?.name.trim() || '';
        if (!name) {
          showToast(t('toast.newCategoryRequired'), 'error');
          setSaving(false);
          return;
        }
        const createdCat = await navApi.createCategory(name, newCategory?.icon || 'folder');
        targetCategoryId = createdCat.category.id;
      }

      const payload: BookmarkFormPayload = { ...formPayload, categoryId: targetCategoryId };
      if (editingBookmark) {
        await navApi.updateBookmark(editingBookmark.id, payload);
        showToast(t('toast.bookmarkUpdated'), 'success');
      } else {
        await navApi.createBookmark(payload);
        showToast(t('toast.bookmarkCreated'), 'success');
      }
      setActiveModal(null);
      await refreshNav();
    } catch (err) {
      showToast(translateApiError(err, t, 'toast.saveFailed'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = useCallback(
    async (item: Bookmark) => {
      try {
        const res = await navApi.togglePin(item.id);
        setBookmarks((prev) => prev.map((b) => (b.id === item.id ? res.bookmark : b)));
        showToast(res.bookmark.isPinned ? t('toast.pinned') : t('toast.unpinned'), 'success');
      } catch (err) {
        showToast(translateApiError(err, t, 'toast.actionFailed'), 'error');
      }
    },
    [showToast, t]
  );

  const handleConfirmDelete = async () => {
    if (activeModal?.type !== 'delete') return;
    const target = activeModal.bookmark;
    setActiveModal(null);
    try {
      await navApi.deleteBookmark(target.id);
      setBookmarks((prev) => prev.filter((b) => b.id !== target.id));
      showToast(t('toast.bookmarkDeleted', { title: target.title }), 'success');
    } catch (err) {
      showToast(translateApiError(err, t, 'toast.deleteFailed'), 'error');
    }
  };

  const handleEditCategorySubmit = async (id: string, title: string, icon: string) => {
    try {
      await navApi.renameCategory(id, title, icon);
      setActiveModal(null);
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
      showToast(
        dir === 'up' ? t('toast.categoryMovedUp') : t('toast.categoryMovedDown'),
        'success'
      );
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

  const handleExport = useCallback(
    async (format: 'json' | 'markdown') => {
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
    },
    [showToast, t]
  );

  const handleImport = useCallback(
    async (format: ImportFormat, content: string, mode: ImportMode, defaultPublic: boolean) => {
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
    },
    [refreshNav, showToast, t]
  );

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

  const closeModal = useCallback(() => setActiveModal(null), []);
  const requestDeleteBookmark = useCallback(
    (bookmark: Bookmark) => setActiveModal({ type: 'delete', bookmark }),
    []
  );
  const requestEditCategory = useCallback(
    (category: Category) => setActiveModal({ type: 'category', category }),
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
        onOpenSettings={() => setActiveModal({ type: 'settings' })}
        onOpenUnlock={openUnlockModal}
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
                onTogglePin={handleTogglePin}
                onEdit={openEditModal}
                onDelete={requestDeleteBookmark}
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
            <CategorySection
              key={cat.id}
              category={cat}
              index={catIdx}
              total={groupedCategories.length}
              authenticated={authenticated}
              editMode={editMode}
              openInNewTab={settings.openInNewTab}
              draggingId={draggingId}
              dragOverId={dragOverId}
              onCategoryContextMenu={handleCategoryContextMenu}
              onMoveCategory={(c, dir) => void handleMoveCategory(c, dir)}
              onEditCategory={requestEditCategory}
              onDeleteCategory={(c) => void handleDeleteCategory(c)}
              onCardContextMenu={handleCardContextMenu}
              onTogglePin={handleTogglePin}
              onEditBookmark={openEditModal}
              onDeleteBookmark={requestDeleteBookmark}
              onMoveBookmark={handleMoveBookmark}
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onDragEnd={handleDragEnd}
              t={t}
            />
          ))
        )}
      </main>

      <Footer site={site} onOpenAbout={() => setActiveModal({ type: 'about' })} t={t} />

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
        onDelete={requestDeleteBookmark}
        t={t}
      />

      <CategoryContextMenu
        state={catCtxMenu}
        onClose={() => setCatCtxMenu(null)}
        onEdit={requestEditCategory}
        onMove={(c, dir) => void handleMoveCategory(c, dir)}
        onDelete={(c) => void handleDeleteCategory(c)}
        t={t}
      />

      <UnlockModal
        open={activeModal?.type === 'unlock'}
        error={unlockError}
        submitting={unlocking}
        onClose={closeModal}
        onSubmit={(pwd) => void handleUnlockSubmit(pwd)}
        t={t}
      />

      <BookmarkEditModal
        open={activeModal?.type === 'bookmark'}
        initialBookmark={activeModal?.type === 'bookmark' ? activeModal.bookmark : null}
        categories={categories}
        bookmarks={bookmarks}
        saving={saving}
        onClose={closeModal}
        onSubmit={(payload, newCat) => void handleSaveBookmark(payload, newCat)}
        t={t}
      />

      <ConfirmDialog
        open={activeModal?.type === 'delete'}
        title={t('modal.delete.title')}
        confirmLabel={t('action.confirmDelete')}
        cancelLabel={t('action.cancel')}
        closeLabel={t('action.close')}
        variant="danger"
        onClose={closeModal}
        onConfirm={() => void handleConfirmDelete()}
      >
        {activeModal?.type === 'delete' && (
          <p>
            {t('modal.delete.confirmPrefix')}
            <strong style={{ color: 'var(--text-main)' }}>{activeModal.bookmark.title}</strong>
            {t('modal.delete.confirmSuffix')}
          </p>
        )}
      </ConfirmDialog>

      <CategoryEditModal
        target={activeModal?.type === 'category' ? activeModal.category : null}
        onClose={closeModal}
        onSubmit={(id, title, icon) => void handleEditCategorySubmit(id, title, icon)}
        t={t}
      />

      <SettingsModal
        open={activeModal?.type === 'settings'}
        authenticated={authenticated}
        settings={settings}
        importing={importing}
        onSettingsChange={setSettings}
        onExport={(fmt) => void handleExport(fmt)}
        onImport={handleImport}
        onInvalidFile={() => showToast(t('transfer.unsupportedFile'), 'error')}
        onClose={closeModal}
        t={t}
      />

      <AboutModal
        open={activeModal?.type === 'about'}
        site={site}
        description={effectiveDescription}
        publicSubtitle={effectivePublicSubtitle}
        authenticated={authenticated}
        bookmarkCount={bookmarks.length}
        categoryCount={categories.length}
        onClose={closeModal}
        t={t}
      />

      <ToastStack toasts={toasts} dismissLabel={t('action.dismissToast')} onDismiss={dismissToast} />
    </div>
  );
};

export default App;
