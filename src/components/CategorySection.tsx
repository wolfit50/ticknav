import React from 'react';
import { BookmarkCard } from './BookmarkCard';
import { CategoryIcon } from './Icons';
import type { TranslateFn } from '../i18n';
import type { Bookmark, Category } from '../types';

export interface GroupedCategory extends Category {
  count: number;
  groups: Array<{
    subCategoryTitle: string;
    items: Bookmark[];
  }>;
}

export interface CategorySectionProps {
  category: GroupedCategory;
  index: number;
  total: number;
  authenticated: boolean;
  editMode: boolean;
  openInNewTab: boolean;
  draggingId: number | null;
  dragOverId: number | null;
  onCategoryContextMenu: (
    e: React.MouseEvent,
    cat: Category,
    count: number,
    idx: number,
    total: number
  ) => void;
  onMoveCategory: (cat: Category, dir: 'up' | 'down') => void;
  onEditCategory: (cat: Category) => void;
  onDeleteCategory: (cat: Category) => void;
  onCardContextMenu: (e: React.MouseEvent, item: Bookmark) => void;
  onTogglePin: (item: Bookmark) => void;
  onEditBookmark: (item: Bookmark) => void;
  onDeleteBookmark: (item: Bookmark) => void;
  onMoveBookmark: (item: Bookmark, direction: 'up' | 'down') => void;
  onDragStart: (e: React.DragEvent, item: Bookmark) => void;
  onDragOver: (e: React.DragEvent, item: Bookmark) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent, item: Bookmark) => void;
  onDragEnd: () => void;
  t: TranslateFn;
}

export const CategorySection: React.FC<CategorySectionProps> = ({
  category: cat,
  index: catIdx,
  total,
  authenticated,
  editMode,
  openInNewTab,
  draggingId,
  dragOverId,
  onCategoryContextMenu,
  onMoveCategory,
  onEditCategory,
  onDeleteCategory,
  onCardContextMenu,
  onTogglePin,
  onEditBookmark,
  onDeleteBookmark,
  onMoveBookmark,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  t,
}) => (
  <section id={`category-${cat.id}`} className="category-section" data-category-section>
    <div
      className="category-header"
      onContextMenu={
        authenticated
          ? (e) => onCategoryContextMenu(e, cat, cat.count, catIdx, total)
          : undefined
      }
      title={authenticated ? t('category.manageTooltip') : undefined}
    >
      <div
        className="category-title-group"
        style={authenticated ? { cursor: 'context-menu' } : undefined}
      >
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
            onClick={() => onMoveCategory(cat, 'up')}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="18 15 12 9 6 15" />
            </svg>
          </button>
          <button
            type="button"
            className="card-action-btn"
            disabled={catIdx === total - 1}
            title={t('category.moveDown')}
            aria-label={t('category.moveDown')}
            onClick={() => onMoveCategory(cat, 'down')}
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
            onClick={() => onEditCategory(cat)}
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
            onClick={() => onDeleteCategory(cat)}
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
              openInNewTab={openInNewTab}
              canManage={authenticated}
              editMode={editMode}
              canMoveUp={itemIdx > 0}
              canMoveDown={itemIdx < group.items.length - 1}
              isDragging={draggingId === item.id}
              isDragOver={dragOverId === item.id}
              onContextMenu={onCardContextMenu}
              onTogglePin={onTogglePin}
              onEdit={onEditBookmark}
              onDelete={onDeleteBookmark}
              onMove={onMoveBookmark}
              onDragStart={onDragStart}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              onDragEnd={onDragEnd}
              t={t}
            />
          ))}
        </div>
      </div>
    ))}
  </section>
);
