import React, { useEffect, useMemo, useState } from 'react';
import { Modal } from '../ui/Modal';
import { IconPickerGrid } from '../Icons';
import { getInitialsSvgUri } from '../BookmarkCard';
import type { TranslateFn } from '../../i18n';
import type { Bookmark, BookmarkFormPayload, Category } from '../../types';

export interface NewCategoryDraft {
  name: string;
  icon: string;
}

export interface BookmarkEditModalProps {
  open: boolean;
  initialBookmark: Bookmark | null;
  categories: Category[];
  bookmarks: Bookmark[];
  saving: boolean;
  onClose: () => void;
  onSubmit: (payload: BookmarkFormPayload, newCategory?: NewCategoryDraft) => void;
  t: TranslateFn;
}

function buildInitialForm(bookmark: Bookmark | null, categories: Category[]): BookmarkFormPayload {
  if (bookmark) {
    return {
      title: bookmark.title,
      url: bookmark.url,
      desc: bookmark.desc,
      categoryId: bookmark.categoryId,
      subCategory: bookmark.subCategory,
      icon: bookmark.icon,
      isPinned: bookmark.isPinned,
      isPublic: bookmark.isPublic,
    };
  }
  return {
    title: '',
    url: '',
    desc: '',
    categoryId: categories[0]?.id || '',
    subCategory: '',
    icon: '',
    isPinned: false,
    isPublic: false,
  };
}

export const BookmarkEditModal: React.FC<BookmarkEditModalProps> = ({
  open,
  initialBookmark,
  categories,
  bookmarks,
  saving,
  onClose,
  onSubmit,
  t,
}) => {
  const [formState, setFormState] = useState<BookmarkFormPayload>(() =>
    buildInitialForm(initialBookmark, categories)
  );
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryIcon, setNewCategoryIcon] = useState('folder');

  // 每次打开或切换编辑目标时重置本地草稿态
  useEffect(() => {
    if (!open) return;
    setFormState(buildInitialForm(initialBookmark, categories));
    setNewCategoryName('');
    setNewCategoryIcon('folder');
  }, [open, initialBookmark, categories]);

  const cachedIconUrl =
    initialBookmark && initialBookmark.iconUrl && initialBookmark.iconUrl !== initialBookmark.icon
      ? initialBookmark.iconUrl
      : null;

  const subCategorySuggestions = useMemo(() => {
    if (!formState.categoryId || formState.categoryId === '__new__') return [];
    const set = new Set<string>();
    for (const b of bookmarks) {
      if (b.categoryId === formState.categoryId && b.subCategory) set.add(b.subCategory);
    }
    return Array.from(set);
  }, [bookmarks, formState.categoryId]);

  const fallbackIcon = useMemo(() => getInitialsSvgUri(formState.title || 'T'), [formState.title]);
  const [debouncedIcon, setDebouncedIcon] = useState<string>(formState.icon.trim());

  // 输入自定义图标地址时做轻量防抖，避免逐字输入触发无效中间请求
  useEffect(() => {
    const trimmed = formState.icon.trim();
    if (!trimmed) {
      setDebouncedIcon('');
      return;
    }
    const timer = window.setTimeout(() => setDebouncedIcon(trimmed), 280);
    return () => window.clearTimeout(timer);
  }, [formState.icon]);

  const validCustomPreview = useMemo(() => {
    if (!debouncedIcon) return '';
    if (
      (debouncedIcon.startsWith('/icons/') || debouncedIcon.startsWith('/favicons/')) &&
      !debouncedIcon.includes('..')
    ) {
      return debouncedIcon;
    }
    try {
      const u = new URL(debouncedIcon);
      if ((u.protocol === 'http:' || u.protocol === 'https:') && u.hostname.includes('.')) {
        return debouncedIcon;
      }
    } catch {}
    return '';
  }, [debouncedIcon]);

  const desiredPreview = validCustomPreview || cachedIconUrl || fallbackIcon;
  const [previewSrc, setPreviewSrc] = useState<string>(desiredPreview);

  useEffect(() => {
    setPreviewSrc(desiredPreview);
  }, [desiredPreview]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (formState.categoryId === '__new__') {
      onSubmit(formState, { name: newCategoryName, icon: newCategoryIcon });
    } else {
      onSubmit(formState);
    }
  };

  const dialogTitle = initialBookmark
    ? t('modal.bookmark.editTitle')
    : t('modal.bookmark.createTitle');

  return (
    <Modal open={open} title={dialogTitle} size="md" closeLabel={t('action.close')} onClose={onClose}>
      <form className="modal-form" onSubmit={handleSubmit}>
        <div className="form-item">
          <label className="form-label">
            {t('modal.bookmark.name')} <span className="required-star">*</span>
          </label>
          <input
            type="text"
            className="form-input"
            required
            value={formState.title}
            onChange={(e) => setFormState((s) => ({ ...s, title: e.target.value }))}
            placeholder={t('modal.bookmark.namePlaceholder')}
          />
        </div>
        <div className="form-item">
          <label className="form-label">
            {t('modal.bookmark.url')} <span className="required-star">*</span>
          </label>
          <input
            type="url"
            className="form-input"
            required
            value={formState.url}
            onChange={(e) => setFormState((s) => ({ ...s, url: e.target.value }))}
            placeholder={t('modal.bookmark.urlPlaceholder')}
          />
        </div>
        <div className="form-row">
          <div className="form-item form-item-half">
            <label className="form-label">{t('modal.bookmark.category')}</label>
            <select
              className="form-select"
              value={formState.categoryId}
              onChange={(e) => setFormState((s) => ({ ...s, categoryId: e.target.value }))}
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.title}
                </option>
              ))}
              <option value="__new__">{t('modal.bookmark.newCategoryOption')}</option>
            </select>
          </div>
          <div className="form-item form-item-half">
            <label className="form-label">
              {t('modal.bookmark.subCategory')}{' '}
              <span className="optional-tag">{t('modal.bookmark.optional')}</span>
            </label>
            <input
              type="text"
              list="subcat-suggestions"
              className="form-input"
              value={formState.subCategory}
              onChange={(e) => setFormState((s) => ({ ...s, subCategory: e.target.value }))}
              placeholder={t('modal.bookmark.subCategoryPlaceholder')}
            />
            <datalist id="subcat-suggestions">
              {subCategorySuggestions.map((sub) => (
                <option key={sub} value={sub} />
              ))}
            </datalist>
          </div>
        </div>
        {formState.categoryId === '__new__' && (
          <>
            <div className="form-item">
              <label className="form-label">
                {t('modal.bookmark.newCategoryName')} <span className="required-star">*</span>
              </label>
              <input
                type="text"
                className="form-input"
                required
                autoFocus
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder={t('modal.bookmark.newCategoryPlaceholder')}
              />
            </div>
            <div className="form-item">
              <label className="form-label">{t('modal.bookmark.categoryIcon')}</label>
              <IconPickerGrid value={newCategoryIcon} onChange={setNewCategoryIcon} t={t} />
            </div>
          </>
        )}
        <div className="form-item">
          <label className="form-label">
            {t('modal.bookmark.desc')}{' '}
            <span className="optional-tag">{t('modal.bookmark.optional')}</span>
          </label>
          <input
            type="text"
            className="form-input"
            value={formState.desc}
            onChange={(e) => setFormState((s) => ({ ...s, desc: e.target.value }))}
            placeholder={t('modal.bookmark.descPlaceholder')}
          />
        </div>
        <div className="form-item">
          <label className="form-label" htmlFor="bookmark-icon-input">
            {t('modal.bookmark.icon')}{' '}
            <span className="optional-tag">{t('modal.bookmark.optional')}</span>
          </label>
          <div className="icon-input-row">
            <div className="bookmark-icon-box icon-input-preview" aria-hidden="true">
              <img
                src={previewSrc}
                alt=""
                className="bookmark-favicon"
                onError={() => {
                  if (previewSrc !== fallbackIcon) setPreviewSrc(fallbackIcon);
                }}
              />
            </div>
            <input
              id="bookmark-icon-input"
              type="text"
              className="form-input"
              value={formState.icon}
              onChange={(e) => setFormState((s) => ({ ...s, icon: e.target.value }))}
              placeholder={t('modal.bookmark.iconPlaceholder')}
            />
            {formState.icon && (
              <button
                type="button"
                className="modal-close-btn icon-clear-btn"
                title={t('modal.bookmark.iconClear')}
                aria-label={t('modal.bookmark.iconClear')}
                onClick={() => setFormState((s) => ({ ...s, icon: '' }))}
              >
                ✕
              </button>
            )}
          </div>
        </div>
        <div className="form-row" style={{ alignItems: 'center', gap: 20 }}>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={formState.isPinned}
              onChange={(e) => setFormState((s) => ({ ...s, isPinned: e.target.checked }))}
            />
            <span>{t('modal.bookmark.isPinned')}</span>
          </label>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={formState.isPublic}
              onChange={(e) => setFormState((s) => ({ ...s, isPublic: e.target.checked }))}
            />
            <span>{t('modal.bookmark.isPublic')}</span>
          </label>
        </div>
        <div className="modal-actions">
          <button type="button" className="modal-btn modal-btn-secondary" onClick={onClose}>
            {t('action.cancel')}
          </button>
          <button type="submit" className="modal-btn modal-btn-primary" disabled={saving}>
            {saving ? t('action.saving') : t('action.save')}
          </button>
        </div>
      </form>
    </Modal>
  );
};
