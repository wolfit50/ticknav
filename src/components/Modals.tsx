import React, { useEffect, useMemo, useRef, useState } from 'react';
import { IconPickerGrid } from './Icons';
import { getInitialsSvgUri } from './BookmarkCard';
import type { LocaleSetting, TranslateFn } from '../i18n';
import type {
  Bookmark,
  BookmarkFormPayload,
  Category,
  ImportFormat,
  ImportMode,
  SiteConfig,
  UserSettings,
} from '../types';

export const UnlockModal: React.FC<{
  open: boolean;
  password: string;
  error: string;
  submitting: boolean;
  onPasswordChange: (val: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  t: TranslateFn;
}> = ({ open, password, error, submitting, onPasswordChange, onClose, onSubmit, t }) => {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel modal-card-sm" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={t('modal.unlock.title')}>
        <div className="modal-header">
          <h3 className="modal-title">{t('modal.unlock.title')}</h3>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label={t('action.close')}>✕</button>
        </div>
        <form className="modal-form" onSubmit={onSubmit}>
          <div className="form-item">
            <label className="form-label" htmlFor="unlock-pwd">{t('modal.unlock.label')}</label>
            <input
              id="unlock-pwd"
              type="password"
              autoComplete="current-password"
              className="form-input"
              autoFocus
              placeholder={t('modal.unlock.placeholder')}
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
            />
            {error && <span style={{ color: '#f87171', fontSize: '0.82rem' }}>{error}</span>}
          </div>
          <div className="modal-actions">
            <button type="button" className="modal-btn modal-btn-secondary" onClick={onClose}>{t('action.cancel')}</button>
            <button type="submit" className="modal-btn modal-btn-primary" disabled={submitting}>
              {submitting ? t('action.verifying') : t('action.unlock')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const BookmarkEditModal: React.FC<{
  open: boolean;
  isEditing: boolean;
  saving: boolean;
  cachedIconUrl?: string | null;
  formState: BookmarkFormPayload;
  categories: Category[];
  subCategorySuggestions: string[];
  newCategoryName: string;
  newCategoryIcon: string;
  onFormChange: React.Dispatch<React.SetStateAction<BookmarkFormPayload>>;
  onNewCategoryNameChange: (val: string) => void;
  onNewCategoryIconChange: (icon: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  t: TranslateFn;
}> = ({
  open,
  isEditing,
  saving,
  cachedIconUrl,
  formState,
  categories,
  subCategorySuggestions,
  newCategoryName,
  newCategoryIcon,
  onFormChange,
  onNewCategoryNameChange,
  onNewCategoryIconChange,
  onClose,
  onSubmit,
  t,
}) => {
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
    if ((debouncedIcon.startsWith('/icons/') || debouncedIcon.startsWith('/favicons/')) && !debouncedIcon.includes('..')) {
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

  if (!open) return null;
  const dialogTitle = isEditing ? t('modal.bookmark.editTitle') : t('modal.bookmark.createTitle');
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel modal-card-md" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={dialogTitle}>
        <div className="modal-header">
          <h3 className="modal-title">{dialogTitle}</h3>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label={t('action.close')}>✕</button>
        </div>
        <form className="modal-form" onSubmit={onSubmit}>
          <div className="form-item">
            <label className="form-label">{t('modal.bookmark.name')} <span className="required-star">*</span></label>
            <input
              type="text"
              className="form-input"
              required
              value={formState.title}
              onChange={(e) => onFormChange((s) => ({ ...s, title: e.target.value }))}
              placeholder={t('modal.bookmark.namePlaceholder')}
            />
          </div>
          <div className="form-item">
            <label className="form-label">{t('modal.bookmark.url')} <span className="required-star">*</span></label>
            <input
              type="url"
              className="form-input"
              required
              value={formState.url}
              onChange={(e) => onFormChange((s) => ({ ...s, url: e.target.value }))}
              placeholder={t('modal.bookmark.urlPlaceholder')}
            />
          </div>
          <div className="form-row">
            <div className="form-item form-item-half">
              <label className="form-label">{t('modal.bookmark.category')}</label>
              <select
                className="form-select"
                value={formState.categoryId}
                onChange={(e) => onFormChange((s) => ({ ...s, categoryId: e.target.value }))}
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.title}</option>
                ))}
                <option value="__new__">{t('modal.bookmark.newCategoryOption')}</option>
              </select>
            </div>
            <div className="form-item form-item-half">
              <label className="form-label">{t('modal.bookmark.subCategory')} <span className="optional-tag">{t('modal.bookmark.optional')}</span></label>
              <input
                type="text"
                list="subcat-suggestions"
                className="form-input"
                value={formState.subCategory}
                onChange={(e) => onFormChange((s) => ({ ...s, subCategory: e.target.value }))}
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
                <label className="form-label">{t('modal.bookmark.newCategoryName')} <span className="required-star">*</span></label>
                <input
                  type="text"
                  className="form-input"
                  required
                  autoFocus
                  value={newCategoryName}
                  onChange={(e) => onNewCategoryNameChange(e.target.value)}
                  placeholder={t('modal.bookmark.newCategoryPlaceholder')}
                />
              </div>
              <div className="form-item">
                <label className="form-label">{t('modal.bookmark.categoryIcon')}</label>
                <IconPickerGrid value={newCategoryIcon} onChange={onNewCategoryIconChange} t={t} />
              </div>
            </>
          )}
          <div className="form-item">
            <label className="form-label">{t('modal.bookmark.desc')} <span className="optional-tag">{t('modal.bookmark.optional')}</span></label>
            <input
              type="text"
              className="form-input"
              value={formState.desc}
              onChange={(e) => onFormChange((s) => ({ ...s, desc: e.target.value }))}
              placeholder={t('modal.bookmark.descPlaceholder')}
            />
          </div>
          <div className="form-item">
            <label className="form-label" htmlFor="bookmark-icon-input">
              {t('modal.bookmark.icon')} <span className="optional-tag">{t('modal.bookmark.optional')}</span>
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
                onChange={(e) => onFormChange((s) => ({ ...s, icon: e.target.value }))}
                placeholder={t('modal.bookmark.iconPlaceholder')}
              />
              {formState.icon && (
                <button
                  type="button"
                  className="modal-close-btn icon-clear-btn"
                  title={t('modal.bookmark.iconClear')}
                  aria-label={t('modal.bookmark.iconClear')}
                  onClick={() => onFormChange((s) => ({ ...s, icon: '' }))}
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
                onChange={(e) => onFormChange((s) => ({ ...s, isPinned: e.target.checked }))}
              />
              <span>{t('modal.bookmark.isPinned')}</span>
            </label>
            <label className="inline-check">
              <input
                type="checkbox"
                checked={formState.isPublic}
                onChange={(e) => onFormChange((s) => ({ ...s, isPublic: e.target.checked }))}
              />
              <span>{t('modal.bookmark.isPublic')}</span>
            </label>
          </div>
          <div className="modal-actions">
            <button type="button" className="modal-btn modal-btn-secondary" onClick={onClose}>{t('action.cancel')}</button>
            <button type="submit" className="modal-btn modal-btn-primary" disabled={saving}>
              {saving ? t('action.saving') : t('action.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const DeleteConfirmModal: React.FC<{
  target: Bookmark | null;
  onClose: () => void;
  onConfirm: () => void;
  t: TranslateFn;
}> = ({ target, onClose, onConfirm, t }) => {
  if (!target) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel modal-card-sm" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={t('modal.delete.title')}>
        <div className="modal-header">
          <h3 className="modal-title">{t('modal.delete.title')}</h3>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label={t('action.close')}>✕</button>
        </div>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
          {t('modal.delete.confirmPrefix')}<strong style={{ color: 'var(--text-main)' }}>{target.title}</strong>{t('modal.delete.confirmSuffix')}
        </p>
        <div className="modal-actions">
          <button type="button" className="modal-btn modal-btn-secondary" onClick={onClose}>{t('action.cancel')}</button>
          <button type="button" className="modal-btn modal-btn-danger" onClick={onConfirm}>{t('action.confirmDelete')}</button>
        </div>
      </div>
    </div>
  );
};

export const CategoryEditModal: React.FC<{
  target: Category | null;
  title: string;
  icon: string;
  onTitleChange: (val: string) => void;
  onIconChange: (icon: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  t: TranslateFn;
}> = ({ target, title, icon, onTitleChange, onIconChange, onClose, onSubmit, t }) => {
  if (!target) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel modal-card-sm" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={t('modal.category.editTitle')}>
        <div className="modal-header">
          <h3 className="modal-title">{t('modal.category.editTitle')}</h3>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label={t('action.close')}>✕</button>
        </div>
        <form className="modal-form" onSubmit={onSubmit}>
          <div className="form-item">
            <label className="form-label" htmlFor="rename-cat-input">{t('modal.category.name')}</label>
            <input
              id="rename-cat-input"
              type="text"
              className="form-input"
              required
              autoFocus
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
            />
          </div>
          <div className="form-item">
            <label className="form-label">{t('modal.bookmark.categoryIcon')}</label>
            <IconPickerGrid value={icon} onChange={onIconChange} t={t} />
          </div>
          <div className="modal-actions">
            <button type="button" className="modal-btn modal-btn-secondary" onClick={onClose}>{t('action.cancel')}</button>
            <button type="submit" className="modal-btn modal-btn-primary">{t('action.save')}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const SettingsModal: React.FC<{
  open: boolean;
  authenticated: boolean;
  settings: UserSettings;
  importing: boolean;
  onSettingsChange: React.Dispatch<React.SetStateAction<UserSettings>>;
  onExport: (format: 'json' | 'markdown') => void;
  onImport: (format: ImportFormat, content: string, mode: ImportMode, defaultPublic: boolean) => Promise<void>;
  onInvalidFile: () => void;
  onClose: () => void;
  t: TranslateFn;
}> = ({
  open,
  authenticated,
  settings,
  importing,
  onSettingsChange,
  onExport,
  onImport,
  onInvalidFile,
  onClose,
  t,
}) => {
  const [importMode, setImportMode] = useState<ImportMode>('merge');
  const [defaultPublic, setDefaultPublic] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const lower = file.name.toLowerCase();
    let format: ImportFormat | null = null;
    if (lower.endsWith('.html') || lower.endsWith('.htm')) format = 'html';
    else if (lower.endsWith('.json')) format = 'json';
    else if (lower.endsWith('.md') || lower.endsWith('.markdown')) format = 'markdown';

    if (!format) {
      onInvalidFile();
      return;
    }

    const content = await file.text();
    await onImport(format, content, importMode, defaultPublic);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel modal-card-md" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={t('modal.settings.title')}>
        <div className="modal-header">
          <h3 className="modal-title">{t('modal.settings.title')}</h3>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label={t('action.close')}>✕</button>
        </div>

        <div className="settings-list">
          <div className="setting-item">
            <div>
              <div className="setting-item-label">{t('modal.settings.language')}</div>
              <div className="setting-item-hint">{t('modal.settings.languageHint')}</div>
            </div>
            <select
              className="form-select setting-select"
              value={settings.locale}
              onChange={(e) =>
                onSettingsChange((s) => ({ ...s, locale: e.target.value as LocaleSetting }))
              }
              aria-label={t('modal.settings.language')}
            >
              <option value="auto">{t('modal.settings.langAuto')}</option>
              <option value="zh-CN">{t('modal.settings.langZh')}</option>
              <option value="en">{t('modal.settings.langEn')}</option>
            </select>
          </div>
          <div className="setting-item">
            <div>
              <div className="setting-item-label">{t('modal.settings.hideDesc')}</div>
              <div className="setting-item-hint">{t('modal.settings.hideDescHint')}</div>
            </div>
            <input
              type="checkbox"
              checked={settings.hideDesc}
              onChange={(e) => onSettingsChange((s) => ({ ...s, hideDesc: e.target.checked }))}
            />
          </div>
          <div className="setting-item">
            <div>
              <div className="setting-item-label">{t('modal.settings.openInNewTab')}</div>
              <div className="setting-item-hint">{t('modal.settings.openInNewTabHint')}</div>
            </div>
            <input
              type="checkbox"
              checked={settings.openInNewTab}
              onChange={(e) => onSettingsChange((s) => ({ ...s, openInNewTab: e.target.checked }))}
            />
          </div>
          <div className="setting-item">
            <div>
              <div className="setting-item-label">{t('modal.settings.showPinned')}</div>
              <div className="setting-item-hint">{t('modal.settings.showPinnedHint')}</div>
            </div>
            <input
              type="checkbox"
              checked={settings.showPinned}
              onChange={(e) => onSettingsChange((s) => ({ ...s, showPinned: e.target.checked }))}
            />
          </div>
        </div>

        {authenticated && (
          <div className="transfer-section">
            <div className="transfer-section-header">
              <div className="setting-item-label">{t('transfer.title')}</div>
              <div className="setting-item-hint">{t('transfer.hint')}</div>
            </div>

            <div className="transfer-export-row">
              <button
                type="button"
                className="modal-btn modal-btn-secondary transfer-btn"
                onClick={() => onExport('json')}
              >
                {t('transfer.exportJson')}
              </button>
              <button
                type="button"
                className="modal-btn modal-btn-secondary transfer-btn"
                onClick={() => onExport('markdown')}
              >
                {t('transfer.exportMarkdown')}
              </button>
            </div>

            <div className="transfer-import-box">
              <div className="transfer-mode-row">
                <label className="form-label" htmlFor="import-mode-select">{t('transfer.importMode')}</label>
                <select
                  id="import-mode-select"
                  className="form-select setting-select"
                  value={importMode}
                  onChange={(e) => setImportMode(e.target.value as ImportMode)}
                >
                  <option value="merge">{t('transfer.modeMerge')}</option>
                  <option value="replace">{t('transfer.modeReplace')}</option>
                </select>
              </div>
              {importMode === 'replace' && (
                <div className="transfer-warning">{t('transfer.replaceWarning')}</div>
              )}
              <label className="inline-check" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                <input
                  type="checkbox"
                  checked={defaultPublic}
                  onChange={(e) => setDefaultPublic(e.target.checked)}
                />
                <span>{t('transfer.defaultPublic')}</span>
              </label>

              <input
                ref={fileInputRef}
                type="file"
                accept=".html,.htm,.json,.md,.markdown"
                hidden
                onChange={(e) => void handleFileChange(e)}
              />
              <button
                type="button"
                className="modal-btn modal-btn-secondary transfer-upload-btn"
                disabled={importing}
                onClick={() => fileInputRef.current?.click()}
              >
                {importing ? t('transfer.importing') : t('transfer.selectFile')}
              </button>
            </div>
          </div>
        )}

        <div className="modal-actions">
          <button type="button" className="modal-btn modal-btn-primary" onClick={onClose}>{t('action.done')}</button>
        </div>
      </div>
    </div>
  );
};

export const AboutModal: React.FC<{
  open: boolean;
  site: SiteConfig;
  description: string;
  publicSubtitle: string;
  authenticated: boolean;
  bookmarkCount: number;
  categoryCount: number;
  onClose: () => void;
  t: TranslateFn;
}> = ({ open, site, description, publicSubtitle, authenticated, bookmarkCount, categoryCount, onClose, t }) => {
  if (!open) return null;
  const scope = authenticated ? t('modal.about.scopeAll') : publicSubtitle;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel modal-card-sm" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={t('modal.about.title', { title: site.title })}>
        <div className="modal-header">
          <h3 className="modal-title">{t('modal.about.title', { title: site.title })}</h3>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label={t('action.close')}>✕</button>
        </div>
        <div className="about-body">
          <p className="about-desc">{description}</p>
          <div className="about-meta-list">
            <div className="about-meta-row">
              <span className="about-meta-label">{t('modal.about.countLabel')}</span>
              <span className="about-meta-value">
                {t('modal.about.countValue', {
                  scope,
                  bookmarks: bookmarkCount,
                  categories: categoryCount,
                })}
              </span>
            </div>
            <div className="about-meta-row">
              <span className="about-meta-label">{t('modal.about.shortcutsLabel')}</span>
              <span className="about-meta-value about-shortcuts">
                <kbd className="kbd-chip">/</kbd> {t('modal.about.shortcutSearch')}
                {!authenticated && (
                  <>
                    <kbd className="kbd-chip">L</kbd> {t('modal.about.shortcutUnlock')}
                  </>
                )}
                <kbd className="kbd-chip">S</kbd> {t('modal.about.shortcutSettings')}
                <kbd className="kbd-chip">Esc</kbd> {t('modal.about.shortcutClose')}
              </span>
            </div>
          </div>
        </div>
        <div className="modal-actions">
          <button type="button" className="modal-btn modal-btn-primary" onClick={onClose}>{t('action.gotIt')}</button>
        </div>
      </div>
    </div>
  );
};
