import type { LocaleSetting } from './i18n';

export interface FooterLink {
  label: string;
  href: string;
}

export interface SiteConfig {
  title: string;
  subtitle: string;
  publicSubtitle: string;
  description: string;
  defaultLocale: LocaleSetting;
  footerCopyright: string;
  footerCopyrightUrl: string;
  footerLinks: FooterLink[];
}

export interface Category {
  id: string;
  title: string;
  icon: string;
  sortOrder: number;
}

export interface Bookmark {
  id: number;
  title: string;
  url: string;
  desc: string;
  categoryId: string;
  subCategory: string;
  icon: string;
  iconUrl: string | null;
  hostname: string;
  isPinned: boolean;
  isPublic: boolean;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface NavPayload {
  authenticated: boolean;
  site: SiteConfig;
  categories: Category[];
  bookmarks: Bookmark[];
}

export type ThemeMode = 'dark' | 'light' | 'system';

export interface UserSettings {
  hideDesc: boolean;
  openInNewTab: boolean;
  showPinned: boolean;
  themeMode: ThemeMode;
  locale: LocaleSetting;
}

export interface BookmarkFormPayload {
  title: string;
  url: string;
  desc: string;
  categoryId: string;
  subCategory: string;
  icon: string;
  isPinned: boolean;
  isPublic: boolean;
}

export interface BookmarkReorderItem {
  id: number;
  categoryId?: string;
  subCategory?: string;
  sortOrder: number;
}

export type ImportFormat = 'html' | 'json' | 'markdown';
export type ImportMode = 'merge' | 'replace';

export interface ImportStats {
  categoriesAdded: number;
  bookmarksAdded: number;
  skippedDuplicates: number;
  skippedInvalid: number;
}
