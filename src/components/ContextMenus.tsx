import React from 'react';
import type { Bookmark, Category } from '../types';

export interface BookmarkCtxState {
  x: number;
  y: number;
  item: Bookmark;
}

export interface CategoryCtxState {
  x: number;
  y: number;
  cat: Category;
  count: number;
  idx: number;
  total: number;
}

export const BookmarkContextMenu: React.FC<{
  state: BookmarkCtxState | null;
  onClose: () => void;
  onCopyUrl: (url: string) => void;
  onTogglePin: (item: Bookmark) => void;
  onEdit: (item: Bookmark) => void;
  onDelete: (item: Bookmark) => void;
}> = ({ state, onClose, onCopyUrl, onTogglePin, onEdit, onDelete }) => {
  if (!state) return null;

  return (
    <div
      className="context-menu-float"
      style={{ left: state.x, top: state.y }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="context-menu-title">{state.item.title}</div>
      <div className="context-menu-divider" />
      <button
        type="button"
        className="context-menu-item"
        onClick={() => {
          window.open(state.item.url, '_blank', 'noopener,noreferrer');
          onClose();
        }}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
          <polyline points="15 3 21 3 21 9" />
          <line x1="10" y1="14" x2="21" y2="3" />
        </svg>
        <span>在新标签页打开</span>
      </button>
      <button
        type="button"
        className="context-menu-item"
        onClick={() => {
          onCopyUrl(state.item.url);
          onClose();
        }}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
        <span>复制网址</span>
      </button>
      <div className="context-menu-divider" />
      <button
        type="button"
        className="context-menu-item"
        onClick={() => {
          const target = state.item;
          onClose();
          onTogglePin(target);
        }}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill={state.item.isPinned ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
        <span>{state.item.isPinned ? '取消置顶' : '置顶常用'}</span>
      </button>
      <button
        type="button"
        className="context-menu-item"
        onClick={() => {
          const target = state.item;
          onClose();
          onEdit(target);
        }}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
        </svg>
        <span>编辑书签</span>
      </button>
      <button
        type="button"
        className="context-menu-item context-menu-item-danger"
        onClick={() => {
          const target = state.item;
          onClose();
          onDelete(target);
        }}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        </svg>
        <span>删除书签</span>
      </button>
    </div>
  );
};

export const CategoryContextMenu: React.FC<{
  state: CategoryCtxState | null;
  onClose: () => void;
  onEdit: (cat: Category) => void;
  onMove: (cat: Category, dir: 'up' | 'down') => void;
  onDelete: (cat: Category) => void;
}> = ({ state, onClose, onEdit, onMove, onDelete }) => {
  if (!state) return null;

  return (
    <div
      className="context-menu-float"
      style={{ left: state.x, top: state.y }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="context-menu-title">分类：{state.cat.title}</div>
      <div className="context-menu-divider" />
      <button
        type="button"
        className="context-menu-item"
        onClick={() => {
          const c = state.cat;
          onClose();
          onEdit(c);
        }}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
        </svg>
        <span>编辑分类</span>
      </button>
      {state.idx > 0 && (
        <button
          type="button"
          className="context-menu-item"
          onClick={() => {
            const c = state.cat;
            onClose();
            onMove(c, 'up');
          }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="18 15 12 9 6 15" />
          </svg>
          <span>上移分类</span>
        </button>
      )}
      {state.idx < state.total - 1 && (
        <button
          type="button"
          className="context-menu-item"
          onClick={() => {
            const c = state.cat;
            onClose();
            onMove(c, 'down');
          }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="6 9 12 15 18 9" />
          </svg>
          <span>下移分类</span>
        </button>
      )}
      <div className="context-menu-divider" />
      <button
        type="button"
        className="context-menu-item context-menu-item-danger"
        disabled={state.count > 0}
        style={state.count > 0 ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
        title={state.count > 0 ? '请先移走或删除该分类下的书签' : '删除空分类'}
        onClick={() => {
          if (state.count > 0) return;
          const c = state.cat;
          onClose();
          onDelete(c);
        }}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        </svg>
        <span>{state.count > 0 ? '删除分类（非空）' : '删除空分类'}</span>
      </button>
    </div>
  );
};
