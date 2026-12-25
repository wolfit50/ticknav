import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { navApi } from './api';
import { useToast } from './hooks/useToast';
import { useSettings } from './hooks/useSettings';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { BookmarkCard } from './components/BookmarkCard';
import { CategoryIcon } from './components/Icons';
import { BookmarkContextMenu, CategoryContextMenu, type BookmarkCtxState, type CategoryCtxState } from './components/ContextMenus';
import { UnlockModal, BookmarkEditModal, DeleteConfirmModal, CategoryEditModal, SettingsModal, AboutModal } from './components/Modals';
import { ToastStack } from './components/ToastStack';
import type { Bookmark, BookmarkFormPayload, Category, NavPayload, SiteConfig } from './types';

const CACHE_KEY = 'ticknav_snapshot_v1';

const DEFAULT_SITE_CONFIG: SiteConfig = {
  title: 'TickNav',
  subtitle: '轻量 · 极速',
  publicSubtitle: '公共精选',
  description: 'TickNav — 基于 Node 22 与 SQLite 的极简高速自托管导航站，本地缓存秒开，实时在线管理。',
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

  const [keyword, setKeyword] = useState<string>('');
  const [activeCatId, setActiveCatId] = useState<string>('');
  const [showBackTop, setShowBackTop] = useState<boolean>(false);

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

  const refreshNav = useCallback(async () => {
    try {
      const payload = await navApi.getNav();
      setAuthenticated(payload.authenticated);
      if (payload.site) setSite(payload.site);
      setCategories(payload.categories);
      setBookmarks(payload.bookmarks);
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
      } catch {}
    } catch (err) {
      showToast(err instanceof Error ? err.message : '数据加载失败', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void refreshNav();
  }, [refreshNav]);

  useEffect(() => {
    document.title = authenticated ? site.title : `${site.title} - ${site.publicSubtitle}`;
  }, [authenticated, site.title, site.publicSubtitle]);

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

  useEffect(() => {
    if (!groupedCategories.length) return;
    if (!activeCatId || !groupedCategories.some((c) => c.id === activeCatId)) {
      setActiveCatId(groupedCategories[0].id);
    }

    let rafId = 0;
    const updateActiveCategory = () => {
      rafId = 0;
      const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-category-section]'));
      if (!sections.length) return;

      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8;
      if (atBottom) {
        const lastId = sections[sections.length - 1].id.replace('category-', '');
        setActiveCatId((prev) => (prev === lastId ? prev : lastId));
        return;
      }

      const navBottom = categoryNavRef.current?.getBoundingClientRect().bottom ?? 76;
      const threshold = Math.max(navBottom + 24, 96);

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

    updateActiveCategory();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [groupedCategories]);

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
      showToast('已解锁私密书签与在线编辑', 'success');
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : '密码验证失败');
    } finally {
      setUnlocking(false);
    }
  };

  const handleLogout = async () => {
    try {
      await navApi.logout();
      await refreshNav();
      showToast('已锁定私密书签', 'info');
    } catch {
      showToast('退出失败，请重试', 'error');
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
          showToast('请输入新分类名称', 'error');
          setSaving(false);
          return;
        }
        const createdCat = await navApi.createCategory(name, newCategoryIcon);
        targetCategoryId = createdCat.category.id;
      }

      const payload: BookmarkFormPayload = { ...formState, categoryId: targetCategoryId };
      if (editingBookmark) {
        await navApi.updateBookmark(editingBookmark.id, payload);
        showToast('书签已更新', 'success');
      } else {
        await navApi.createBookmark(payload);
        showToast('书签已添加', 'success');
      }
      setEditModalOpen(false);
      await refreshNav();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '保存失败', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (item: Bookmark) => {
    try {
      const res = await navApi.togglePin(item.id);
      setBookmarks((prev) => prev.map((b) => (b.id === item.id ? res.bookmark : b)));
      showToast(res.bookmark.isPinned ? '已置顶' : '已取消置顶', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '操作失败', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    try {
      await navApi.deleteBookmark(target.id);
      setBookmarks((prev) => prev.filter((b) => b.id !== target.id));
      showToast(`已删除「${target.title}」`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '删除失败', 'error');
    }
  };

  const handleEditCategorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCatTarget || !editCatTitle.trim()) return;
    try {
      await navApi.renameCategory(editCatTarget.id, editCatTitle.trim(), editCatIcon);
      setEditCatTarget(null);
      await refreshNav();
      showToast('分类已更新', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '保存分类失败', 'error');
    }
  };

  const handleMoveCategory = async (cat: Category, dir: 'up' | 'down') => {
    try {
      await navApi.moveCategory(cat.id, dir);
      await refreshNav();
      showToast(dir === 'up' ? '分类已上移' : '分类已下移', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '调整顺序失败', 'error');
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    try {
      await navApi.deleteCategory(cat.id);
      await refreshNav();
      showToast(`已删除分类「${cat.title}」`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '删除分类失败', 'error');
    }
  };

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
        site={site}
        authenticated={authenticated}
        keyword={keyword}
        onKeywordChange={setKeyword}
        filterInputRef={filterInputRef}
        themeMode={settings.themeMode}
        onCycleTheme={cycleTheme}
        onOpenCreate={openCreateModal}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenUnlock={() => {
          setUnlockError('');
          setPasswordInput('');
          setUnlockOpen(true);
        }}
        onLogout={handleLogout}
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
              <h2 className="category-title">置顶</h2>
            </div>
          </div>
          <div className="cards-grid">
            {pinnedItems.map((item) => (
              <BookmarkCard
                key={`pin-${item.id}`}
                item={item}
                openInNewTab={settings.openInNewTab}
                canManage={authenticated}
                onContextMenu={handleCardContextMenu}
              />
            ))}
          </div>
        </section>
      )}

      {groupedCategories.length > 0 && (
        <nav ref={categoryNavRef} className="category-nav-sticky" aria-label="分类导航">
          {groupedCategories.map((cat) => (
            <a
              key={cat.id}
              href={`#category-${cat.id}`}
              data-nav-cat={cat.id}
              className={`nav-pill-item ${activeCatId === cat.id ? 'active' : ''}`}
              onClick={() => setActiveCatId(cat.id)}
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
          <div className="filter-empty-state show">正在加载书签...</div>
        ) : groupedCategories.length === 0 ? (
          <div className="filter-empty-state show">
            <p style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: 6 }}>
              未找到匹配的书签
            </p>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              尝试不同的关键词，或按 Esc 快速清空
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
                title={authenticated ? '右键管理分类（编辑、调序、删除）' : undefined}
              >
                <div className="category-title-group" style={authenticated ? { cursor: 'context-menu' } : undefined}>
                  <span className="category-title-icon">
                    <CategoryIcon name={cat.icon} size={18} />
                  </span>
                  <h2 className="category-title">{cat.title}</h2>
                </div>
              </div>

              {cat.count === 0 && (
                <p style={{ fontSize: '0.84rem', color: 'var(--text-faint)', padding: '6px 2px' }}>
                  暂无书签（右键上方分类标题可编辑或删除）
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
                    {group.items.map((item) => (
                      <BookmarkCard
                        key={item.id}
                        item={item}
                        openInNewTab={settings.openInNewTab}
                        canManage={authenticated}
                        onContextMenu={handleCardContextMenu}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </section>
          ))
        )}
      </main>

      <Footer site={site} onOpenAbout={() => setAboutOpen(true)} />

      {showBackTop && (
        <button
          type="button"
          className="back-to-top-btn"
          aria-label="回到顶部"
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
          showToast('已复制网址', 'success');
        }}
        onTogglePin={(item) => void handleTogglePin(item)}
        onEdit={openEditModal}
        onDelete={setDeleteTarget}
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
      />

      <UnlockModal
        open={unlockOpen}
        password={passwordInput}
        error={unlockError}
        submitting={unlocking}
        onPasswordChange={setPasswordInput}
        onClose={() => setUnlockOpen(false)}
        onSubmit={handleUnlockSubmit}
      />

      <BookmarkEditModal
        open={editModalOpen}
        isEditing={Boolean(editingBookmark)}
        saving={saving}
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
      />

      <DeleteConfirmModal
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />

      <CategoryEditModal
        target={editCatTarget}
        title={editCatTitle}
        icon={editCatIcon}
        onTitleChange={setEditCatTitle}
        onIconChange={setEditCatIcon}
        onClose={() => setEditCatTarget(null)}
        onSubmit={handleEditCategorySubmit}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onSettingsChange={setSettings}
        onClose={() => setSettingsOpen(false)}
      />

      <AboutModal
        open={aboutOpen}
        site={site}
        authenticated={authenticated}
        bookmarkCount={bookmarks.length}
        categoryCount={categories.length}
        onClose={() => setAboutOpen(false)}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export default App;
