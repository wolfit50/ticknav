import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';

interface CategoryRefItem {
  id: string;
}

/**
 * 封装吸顶分类导航的 ScrollSpy、Hash 初次定位、点击平滑滚动锁、返回顶部与移动端胶囊居中
 */
export function useCategoryScrollSpy(categories: CategoryRefItem[], loading: boolean) {
  const [activeCatId, setActiveCatId] = useState<string>('');
  const [showBackTop, setShowBackTop] = useState<boolean>(false);

  const categoryNavRef = useRef<HTMLElement>(null);
  const scrollLockRef = useRef<{ catId: string; targetY: number; expiresAt: number } | null>(null);
  const initialHashHandledRef = useRef(false);

  useEffect(() => {
    const onScroll = () => setShowBackTop(window.scrollY > 360);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const getStickyScrollOffset = useCallback(() => {
    const navHeight = categoryNavRef.current?.offsetHeight ?? 46;
    // 吸顶位置 16px + 导航栏自身高度 + 18px 视觉呼吸间距
    return 16 + navHeight + 18;
  }, []);

  const scrollToCategory = useCallback(
    (catId: string, behavior: ScrollBehavior = 'smooth') => {
      const section = document.getElementById(`category-${catId}`);
      if (!section) return;

      const offset = getStickyScrollOffset();
      const rawTargetY = section.getBoundingClientRect().top + window.scrollY - offset;
      const maxScrollY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const clampedTargetY = Math.max(0, Math.min(maxScrollY, Math.round(rawTargetY)));

      setActiveCatId(catId);
      scrollLockRef.current = {
        catId,
        targetY: clampedTargetY,
        expiresAt: Date.now() + (behavior === 'smooth' ? 900 : 150),
      };

      if (window.location.hash !== `#category-${catId}`) {
        window.history.replaceState(null, '', `#category-${catId}`);
      }

      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({
        top: clampedTargetY,
        behavior: prefersReduced ? 'auto' : behavior,
      });
    },
    [getStickyScrollOffset]
  );

  const handleSelectCategory = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, catId: string) => {
      e.preventDefault();
      scrollToCategory(catId, 'smooth');
    },
    [scrollToCategory]
  );

  // 首次带 #category-xxx 哈希加载完数据后，自动精准定位到目标分类
  useEffect(() => {
    if (loading || initialHashHandledRef.current || !categories.length) return;
    initialHashHandledRef.current = true;
    const hash = window.location.hash;
    if (!hash.startsWith('#category-')) return;
    const targetId = decodeURIComponent(hash.slice('#category-'.length));
    if (categories.some((c) => c.id === targetId)) {
      window.requestAnimationFrame(() => scrollToCategory(targetId, 'auto'));
    }
  }, [loading, categories, scrollToCategory]);

  useEffect(() => {
    if (!categories.length) return;
    if (!activeCatId || !categories.some((c) => c.id === activeCatId)) {
      setActiveCatId(categories[0].id);
    }

    let rafId = 0;
    const releaseScrollLock = () => {
      scrollLockRef.current = null;
    };

    const updateActiveCategory = () => {
      rafId = 0;
      const lock = scrollLockRef.current;
      if (lock) {
        const stillInFlight = Date.now() < lock.expiresAt;
        const nearLockedTarget = Math.abs(window.scrollY - lock.targetY) <= 12;
        if (stillInFlight || nearLockedTarget) {
          setActiveCatId((prev) => (prev === lock.catId ? prev : lock.catId));
          return;
        }
        scrollLockRef.current = null;
      }

      const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-category-section]'));
      if (!sections.length) return;

      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8;
      if (atBottom) {
        const lastId = sections[sections.length - 1].id.replace('category-', '');
        setActiveCatId((prev) => (prev === lastId ? prev : lastId));
        return;
      }

      const threshold = getStickyScrollOffset() + 16;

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

    const onKeyScroll = (e: KeyboardEvent) => {
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key)) {
        releaseScrollLock();
      }
    };

    updateActiveCategory();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    window.addEventListener('wheel', releaseScrollLock, { passive: true });
    window.addEventListener('touchstart', releaseScrollLock, { passive: true });
    window.addEventListener('keydown', onKeyScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('wheel', releaseScrollLock);
      window.removeEventListener('touchstart', releaseScrollLock);
      window.removeEventListener('keydown', onKeyScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [categories, getStickyScrollOffset]);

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
  }, [activeCatId, categories]);

  return {
    activeCatId,
    showBackTop,
    categoryNavRef,
    handleSelectCategory,
  };
}
