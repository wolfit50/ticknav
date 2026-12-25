import React from 'react';
import { BrandLogo } from './Icons';
import type { SiteConfig, ThemeMode } from '../types';

interface HeaderProps {
  site: SiteConfig;
  authenticated: boolean;
  keyword: string;
  onKeywordChange: (val: string) => void;
  filterInputRef: React.RefObject<HTMLInputElement | null>;
  themeMode: ThemeMode;
  onCycleTheme: () => void;
  onOpenCreate: () => void;
  onOpenSettings: () => void;
  onOpenUnlock: () => void;
  onLogout: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  site,
  authenticated,
  keyword,
  onKeywordChange,
  filterInputRef,
  themeMode,
  onCycleTheme,
  onOpenCreate,
  onOpenSettings,
  onOpenUnlock,
  onLogout,
}) => {
  const themeTooltip =
    themeMode === 'dark'
      ? '深色模式（点击切换到浅色）'
      : themeMode === 'light'
        ? '浅色模式（点击跟随系统）'
        : '跟随系统（点击切换到深色）';

  return (
    <header className="site-header">
      <div className="brand-wrapper">
        <BrandLogo />
        <div>
          <h1 className="brand-title">{site.title}</h1>
          <span className="brand-subtitle">{authenticated ? site.subtitle : site.publicSubtitle}</span>
        </div>
      </div>

      <div className="header-actions">
        <div className="quick-filter-wrapper">
          <svg className="quick-filter-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            ref={filterInputRef}
            type="text"
            className="quick-filter-input"
            placeholder="即时过滤..."
            value={keyword}
            onChange={(e) => onKeywordChange(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            aria-label="实时过滤书签"
          />
          {keyword ? (
            <button
              type="button"
              className="quick-filter-clear-btn"
              aria-label="清空过滤输入"
              onClick={() => {
                onKeywordChange('');
                filterInputRef.current?.focus();
              }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          ) : (
            <kbd className="quick-filter-shortcut" title="按 / 键快速聚焦">/</kbd>
          )}
        </div>

        {authenticated && (
          <button
            type="button"
            className="theme-toggle-btn"
            onClick={onOpenCreate}
            aria-label="添加新书签"
            title="添加新书签 (N)"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
        )}

        <button
          type="button"
          className="theme-toggle-btn"
          onClick={onCycleTheme}
          aria-label={themeTooltip}
          title={themeTooltip}
        >
          {themeMode === 'dark' ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          ) : themeMode === 'light' ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
              <line x1="8" y1="21" x2="16" y2="21" />
              <line x1="12" y1="17" x2="12" y2="21" />
            </svg>
          )}
        </button>

        <button
          type="button"
          className="theme-toggle-btn"
          onClick={onOpenSettings}
          aria-label="偏好设置"
          title="偏好设置 (S)"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>

        {authenticated ? (
          <button
            type="button"
            className="theme-toggle-btn"
            onClick={onLogout}
            aria-label="锁定并退出"
            title="锁定并退出"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 9.9-1" />
            </svg>
          </button>
        ) : (
          <button
            type="button"
            className="theme-toggle-btn"
            onClick={onOpenUnlock}
            aria-label="解锁私密书签"
            title="解锁私密书签 (L)"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </button>
        )}
      </div>
    </header>
  );
};
