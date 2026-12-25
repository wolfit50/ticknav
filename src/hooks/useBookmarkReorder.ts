import type React from 'react';
import { useCallback, useState } from 'react';
import { navApi } from '../api';
import type { TranslateFn } from '../i18n';
import type { Bookmark, BookmarkReorderItem } from '../types';

type ShowToastFn = (message: string, type?: 'info' | 'success' | 'error') => void;

/**
 * 封装书签拖拽、上下微调及乐观排序持久化（失败自动回滚）
 */
export function useBookmarkReorder(
  bookmarks: Bookmark[],
  setBookmarks: React.Dispatch<React.SetStateAction<Bookmark[]>>,
  showToast: ShowToastFn,
  t: TranslateFn
) {
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [dragOverId, setDragOverId] = useState<number | null>(null);

  const persistBookmarkOrder = useCallback(
    async (sourceId: number, targetId: number) => {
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
      const insertIdx =
        prevSnapshot.findIndex((b) => b.id === sourceId) <
        prevSnapshot.findIndex((b) => b.id === targetId)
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
    },
    [bookmarks, setBookmarks, showToast, t]
  );

  const handleMoveBookmark = useCallback(
    (item: Bookmark, direction: 'up' | 'down') => {
      const groupItems = bookmarks.filter(
        (b) => b.categoryId === item.categoryId && b.subCategory === item.subCategory
      );
      const idx = groupItems.findIndex((b) => b.id === item.id);
      if (idx === -1) return;
      const neighbor = direction === 'up' ? groupItems[idx - 1] : groupItems[idx + 1];
      if (!neighbor) return;
      void persistBookmarkOrder(item.id, neighbor.id);
    },
    [bookmarks, persistBookmarkOrder]
  );

  const handleDragStart = useCallback((e: React.DragEvent, item: Bookmark) => {
    setDraggingId(item.id);
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(item.id));
    }
  }, []);

  const handleDragOver = useCallback(
    (e: React.DragEvent, item: Bookmark) => {
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'move';
      }
      if (draggingId !== null && draggingId !== item.id) {
        setDragOverId(item.id);
      }
    },
    [draggingId]
  );

  const handleDragLeave = useCallback(() => {
    setDragOverId(null);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent, target: Bookmark) => {
      e.preventDefault();
      const fallbackId = Number(e.dataTransfer?.getData('text/plain'));
      const srcId = draggingId ?? (Number.isInteger(fallbackId) && fallbackId > 0 ? fallbackId : null);
      setDraggingId(null);
      setDragOverId(null);
      if (srcId !== null && srcId !== target.id) {
        void persistBookmarkOrder(srcId, target.id);
      }
    },
    [draggingId, persistBookmarkOrder]
  );

  const handleDragEnd = useCallback(() => {
    setDraggingId(null);
    setDragOverId(null);
  }, []);

  return {
    draggingId,
    dragOverId,
    handleMoveBookmark,
    handleDragStart,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleDragEnd,
  };
}
