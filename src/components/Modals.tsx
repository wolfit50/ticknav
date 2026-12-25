import React from 'react';
import { IconPickerGrid } from './Icons';
import type { Bookmark, BookmarkFormPayload, Category, SiteConfig, UserSettings } from '../types';

export const UnlockModal: React.FC<{
  open: boolean;
  password: string;
  error: string;
  submitting: boolean;
  onPasswordChange: (val: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}> = ({ open, password, error, submitting, onPasswordChange, onClose, onSubmit }) => {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel modal-card-sm" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="解锁私密书签">
        <div className="modal-header">
          <h3 className="modal-title">解锁私密书签</h3>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="关闭">✕</button>
        </div>
        <form className="modal-form" onSubmit={onSubmit}>
          <div className="form-item">
            <label className="form-label" htmlFor="unlock-pwd">访问密码</label>
            <input
              id="unlock-pwd"
              type="password"
              className="form-input"
              autoFocus
              placeholder="请输入访问密码"
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
            />
            {error && <span style={{ color: '#f87171', fontSize: '0.82rem' }}>{error}</span>}
          </div>
          <div className="modal-actions">
            <button type="button" className="modal-btn modal-btn-secondary" onClick={onClose}>取消</button>
            <button type="submit" className="modal-btn modal-btn-primary" disabled={submitting}>
              {submitting ? '验证中...' : '解锁'}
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
}> = ({
  open,
  isEditing,
  saving,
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
}) => {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel modal-card-md" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={isEditing ? '编辑书签' : '添加新书签'}>
        <div className="modal-header">
          <h3 className="modal-title">{isEditing ? '编辑书签' : '添加新书签'}</h3>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="关闭">✕</button>
        </div>
        <form className="modal-form" onSubmit={onSubmit}>
          <div className="form-item">
            <label className="form-label">名称 <span className="required-star">*</span></label>
            <input
              type="text"
              className="form-input"
              required
              value={formState.title}
              onChange={(e) => onFormChange((s) => ({ ...s, title: e.target.value }))}
              placeholder="例如：GitHub"
            />
          </div>
          <div className="form-item">
            <label className="form-label">网址 <span className="required-star">*</span></label>
            <input
              type="url"
              className="form-input"
              required
              value={formState.url}
              onChange={(e) => onFormChange((s) => ({ ...s, url: e.target.value }))}
              placeholder="https://example.com"
            />
          </div>
          <div className="form-row">
            <div className="form-item form-item-half">
              <label className="form-label">分类</label>
              <select
                className="form-select"
                value={formState.categoryId}
                onChange={(e) => onFormChange((s) => ({ ...s, categoryId: e.target.value }))}
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.title}</option>
                ))}
                <option value="__new__">+ 新建分类...</option>
              </select>
            </div>
            <div className="form-item form-item-half">
              <label className="form-label">子分组 <span className="optional-tag">(可选)</span></label>
              <input
                type="text"
                list="subcat-suggestions"
                className="form-input"
                value={formState.subCategory}
                onChange={(e) => onFormChange((s) => ({ ...s, subCategory: e.target.value }))}
                placeholder="选择已有或输入新分组"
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
                <label className="form-label">新分类名称 <span className="required-star">*</span></label>
                <input
                  type="text"
                  className="form-input"
                  required
                  autoFocus
                  value={newCategoryName}
                  onChange={(e) => onNewCategoryNameChange(e.target.value)}
                  placeholder="输入主分类名称，保存书签时自动创建"
                />
              </div>
              <div className="form-item">
                <label className="form-label">分类图标</label>
                <IconPickerGrid value={newCategoryIcon} onChange={onNewCategoryIconChange} />
              </div>
            </>
          )}
          <div className="form-item">
            <label className="form-label">简要说明 <span className="optional-tag">(可选)</span></label>
            <input
              type="text"
              className="form-input"
              value={formState.desc}
              onChange={(e) => onFormChange((s) => ({ ...s, desc: e.target.value }))}
              placeholder="一句话描述该站点用途"
            />
          </div>
          <div className="form-row" style={{ alignItems: 'center', gap: 20 }}>
            <label className="inline-check">
              <input
                type="checkbox"
                checked={formState.isPinned}
                onChange={(e) => onFormChange((s) => ({ ...s, isPinned: e.target.checked }))}
              />
              <span>置顶常用</span>
            </label>
            <label className="inline-check">
              <input
                type="checkbox"
                checked={formState.isPublic}
                onChange={(e) => onFormChange((s) => ({ ...s, isPublic: e.target.checked }))}
              />
              <span>访客可见</span>
            </label>
          </div>
          <div className="modal-actions">
            <button type="button" className="modal-btn modal-btn-secondary" onClick={onClose}>取消</button>
            <button type="submit" className="modal-btn modal-btn-primary" disabled={saving}>
              {saving ? '保存中...' : '保存'}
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
}> = ({ target, onClose, onConfirm }) => {
  if (!target) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel modal-card-sm" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="确认删除书签">
        <div className="modal-header">
          <h3 className="modal-title">删除书签</h3>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="关闭">✕</button>
        </div>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
          确定要永久删除「<strong style={{ color: 'var(--text-main)' }}>{target.title}</strong>」吗？
        </p>
        <div className="modal-actions">
          <button type="button" className="modal-btn modal-btn-secondary" onClick={onClose}>取消</button>
          <button type="button" className="modal-btn modal-btn-danger" onClick={onConfirm}>确认删除</button>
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
}> = ({ target, title, icon, onTitleChange, onIconChange, onClose, onSubmit }) => {
  if (!target) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel modal-card-sm" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="编辑分类">
        <div className="modal-header">
          <h3 className="modal-title">编辑分类</h3>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="关闭">✕</button>
        </div>
        <form className="modal-form" onSubmit={onSubmit}>
          <div className="form-item">
            <label className="form-label" htmlFor="rename-cat-input">分类名称</label>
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
            <label className="form-label">分类图标</label>
            <IconPickerGrid value={icon} onChange={onIconChange} />
          </div>
          <div className="modal-actions">
            <button type="button" className="modal-btn modal-btn-secondary" onClick={onClose}>取消</button>
            <button type="submit" className="modal-btn modal-btn-primary">保存</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const SettingsModal: React.FC<{
  open: boolean;
  settings: UserSettings;
  onSettingsChange: React.Dispatch<React.SetStateAction<UserSettings>>;
  onClose: () => void;
}> = ({ open, settings, onSettingsChange, onClose }) => {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel modal-card-md" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="偏好设置">
        <div className="modal-header">
          <h3 className="modal-title">偏好设置</h3>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="关闭">✕</button>
        </div>
        <div className="settings-list">
          <div className="setting-item">
            <div>
              <div className="setting-item-label">隐藏书签说明（极简紧凑）</div>
              <div className="setting-item-hint">仅显示图标与名称，一屏容纳更多站点</div>
            </div>
            <input
              type="checkbox"
              checked={settings.hideDesc}
              onChange={(e) => onSettingsChange((s) => ({ ...s, hideDesc: e.target.checked }))}
            />
          </div>
          <div className="setting-item">
            <div>
              <div className="setting-item-label">在新标签页打开网址</div>
              <div className="setting-item-hint">关闭后将在当前窗口直接跳转</div>
            </div>
            <input
              type="checkbox"
              checked={settings.openInNewTab}
              onChange={(e) => onSettingsChange((s) => ({ ...s, openInNewTab: e.target.checked }))}
            />
          </div>
          <div className="setting-item">
            <div>
              <div className="setting-item-label">显示置顶区</div>
              <div className="setting-item-hint">在首屏优先呈现置顶书签</div>
            </div>
            <input
              type="checkbox"
              checked={settings.showPinned}
              onChange={(e) => onSettingsChange((s) => ({ ...s, showPinned: e.target.checked }))}
            />
          </div>
        </div>
        <div className="modal-actions">
          <button type="button" className="modal-btn modal-btn-primary" onClick={onClose}>完成</button>
        </div>
      </div>
    </div>
  );
};

export const AboutModal: React.FC<{
  open: boolean;
  site: SiteConfig;
  authenticated: boolean;
  bookmarkCount: number;
  categoryCount: number;
  onClose: () => void;
}> = ({ open, site, authenticated, bookmarkCount, categoryCount, onClose }) => {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel modal-card-sm" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={`关于 ${site.title}`}>
        <div className="modal-header">
          <h3 className="modal-title">关于 {site.title}</h3>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="关闭">✕</button>
        </div>
        <div className="about-body">
          <p className="about-desc">{site.description}</p>
          <div className="about-meta-list">
            <div className="about-meta-row">
              <span className="about-meta-label">当前收录</span>
              <span className="about-meta-value">
                {authenticated ? '全部' : site.publicSubtitle} {bookmarkCount} 个站点 · {categoryCount} 个分类
              </span>
            </div>
            <div className="about-meta-row">
              <span className="about-meta-label">快捷键</span>
              <span className="about-meta-value about-shortcuts">
                <kbd className="kbd-chip">/</kbd> 搜索
                {!authenticated && (
                  <>
                    <kbd className="kbd-chip">L</kbd> 解锁
                  </>
                )}
                <kbd className="kbd-chip">S</kbd> 设置
                <kbd className="kbd-chip">Esc</kbd> 关闭
              </span>
            </div>
          </div>
        </div>
        <div className="modal-actions">
          <button type="button" className="modal-btn modal-btn-primary" onClick={onClose}>知道了</button>
        </div>
      </div>
    </div>
  );
};
