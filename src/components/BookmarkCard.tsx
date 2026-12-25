import React, { useEffect, useMemo, useState } from 'react';
import type { TranslateFn } from '../i18n';
import type { Bookmark } from '../types';

export function getInitialsSvgUri(name: string): string {
  const rawChar = (name.trim()[0] || '✦').toUpperCase();
  const char = rawChar.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#0284c7"/><stop offset="100%" stop-color="#06b6d4"/></linearGradient></defs><rect width="48" height="48" rx="12" fill="url(#g)"/><text x="50%" y="54%" font-family="system-ui,-apple-system,sans-serif" font-size="22" font-weight="700" fill="#ffffff" text-anchor="middle" dominant-baseline="middle">${char}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

interface BookmarkCardProps {
  item: Bookmark;
  openInNewTab: boolean;
  canManage: boolean;
  editMode?: boolean;
  isPinnedSection?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  isDragging?: boolean;
  isDragOver?: boolean;
  onContextMenu: (e: React.MouseEvent, item: Bookmark) => void;
  onTogglePin?: (item: Bookmark) => void;
  onEdit?: (item: Bookmark) => void;
  onDelete?: (item: Bookmark) => void;
  onMove?: (item: Bookmark, direction: 'up' | 'down') => void;
  onDragStart?: (e: React.DragEvent, item: Bookmark) => void;
  onDragOver?: (e: React.DragEvent, item: Bookmark) => void;
  onDragLeave?: () => void;
  onDrop?: (e: React.DragEvent, item: Bookmark) => void;
  onDragEnd?: () => void;
  t: TranslateFn;
}

export const BookmarkCard: React.FC<BookmarkCardProps> = React.memo(({
  item,
  openInNewTab,
  canManage,
  editMode = false,
  isPinnedSection = false,
  canMoveUp = false,
  canMoveDown = false,
  isDragging = false,
  isDragOver = false,
  onContextMenu,
  onTogglePin,
  onEdit,
  onDelete,
  onMove,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  t,
}) => {
  const fallback = useMemo(() => getInitialsSvgUri(item.title), [item.title]);
  const [src, setSrc] = useState<string>(item.iconUrl || fallback);

  useEffect(() => {
    setSrc(item.iconUrl || fallback);
  }, [item.iconUrl, fallback]);

  const iconBox = (
    <div className="bookmark-icon-box">
      <img
        src={src}
        alt={item.title}
        className="bookmark-favicon"
        loading="lazy"
        decoding="async"
        onError={() => {
          if (src !== fallback) setSrc(fallback);
        }}
      />
    </div>
  );

  const infoBox = (
    <div className="bookmark-info">
      <span className="bookmark-title">
        {item.title}
        {editMode && !item.isPublic && (
          <span className="bookmark-private-badge">{t('bookmark.privateBadge')}</span>
        )}
      </span>
      {item.desc && <span className="bookmark-desc">{item.desc}</span>}
    </div>
  );

  if (canManage && editMode) {
    const canDrag = !isPinnedSection;
    return (
      <div
        className={`bookmark-card bookmark-card--editing ${isDragging ? 'is-dragging' : ''} ${isDragOver ? 'is-drag-over' : ''}`}
        draggable={canDrag}
        onDragStart={canDrag ? (e) => onDragStart?.(e, item) : undefined}
        onDragOver={canDrag ? (e) => onDragOver?.(e, item) : undefined}
        onDragLeave={canDrag ? () => onDragLeave?.() : undefined}
        onDrop={canDrag ? (e) => onDrop?.(e, item) : undefined}
        onDragEnd={canDrag ? () => onDragEnd?.() : undefined}
        onContextMenu={(e) => onContextMenu(e, item)}
      >
        <div className="bookmark-card-main">
          {canDrag && (
            <span className="bookmark-drag-handle" title={t('bookmark.dragHint')} aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <circle cx="9" cy="6" r="1.8" />
                <circle cx="15" cy="6" r="1.8" />
                <circle cx="9" cy="12" r="1.8" />
                <circle cx="15" cy="12" r="1.8" />
                <circle cx="9" cy="18" r="1.8" />
                <circle cx="15" cy="18" r="1.8" />
              </svg>
            </span>
          )}
          {iconBox}
          {infoBox}
        </div>

        <div className="bookmark-edit-actions">
          {!isPinnedSection && (
            <>
              <button
                type="button"
                className="card-action-btn"
                disabled={!canMoveUp}
                title={t('bookmark.moveUp')}
                aria-label={t('bookmark.moveUp')}
                onClick={() => onMove?.(item, 'up')}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="18 15 12 9 6 15" />
                </svg>
              </button>
              <button
                type="button"
                className="card-action-btn"
                disabled={!canMoveDown}
                title={t('bookmark.moveDown')}
                aria-label={t('bookmark.moveDown')}
                onClick={() => onMove?.(item, 'down')}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
            </>
          )}
          <button
            type="button"
            className={`card-action-btn ${item.isPinned ? 'is-pinned' : ''}`}
            title={item.isPinned ? t('bookmark.unpin') : t('bookmark.pin')}
            aria-label={item.isPinned ? t('bookmark.unpin') : t('bookmark.pin')}
            onClick={() => onTogglePin?.(item)}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill={item.isPinned ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
          </button>
          <button
            type="button"
            className="card-action-btn"
            title={t('bookmark.edit')}
            aria-label={t('bookmark.edit')}
            onClick={() => onEdit?.(item)}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
            </svg>
          </button>
          <button
            type="button"
            className="card-action-btn card-action-btn--danger"
            title={t('bookmark.delete')}
            aria-label={t('bookmark.delete')}
            onClick={() => onDelete?.(item)}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
          </button>
        </div>
      </div>
    );
  }

  return (
    <a
      href={item.url}
      target={openInNewTab ? '_blank' : '_self'}
      rel="noopener noreferrer"
      className="bookmark-card"
      title={`${item.title}${item.desc ? ` - ${item.desc}` : ''}`}
      onContextMenu={canManage ? (e) => onContextMenu(e, item) : undefined}
    >
      {iconBox}
      {infoBox}
    </a>
  );
});
