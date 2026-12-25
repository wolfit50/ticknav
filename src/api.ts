import type {
  Bookmark,
  BookmarkFormPayload,
  BookmarkReorderItem,
  Category,
  ImportFormat,
  ImportMode,
  ImportStats,
  NavPayload,
} from './types';

export class ApiError extends Error {
  code?: string;
  status: number;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errPayload = data as { error?: string; code?: string };
    throw new ApiError(errPayload.error || `HTTP ${res.status}`, res.status, errPayload.code);
  }
  return data as T;
}

export const navApi = {
  getNav: () => request<NavPayload>('/api/nav'),
  login: (password: string) =>
    request<{ ok: boolean; authenticated: boolean }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  logout: () =>
    request<{ ok: boolean; authenticated: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),
  createBookmark: (payload: BookmarkFormPayload) =>
    request<{ ok: boolean; bookmark: Bookmark }>('/api/bookmarks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateBookmark: (id: number, payload: BookmarkFormPayload) =>
    request<{ ok: boolean; bookmark: Bookmark }>(`/api/bookmarks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  reorderBookmarks: (items: BookmarkReorderItem[]) =>
    request<{ ok: boolean; updated: number }>('/api/bookmarks/reorder', {
      method: 'PATCH',
      body: JSON.stringify({ items }),
    }),
  togglePin: (id: number) =>
    request<{ ok: boolean; bookmark: Bookmark }>(`/api/bookmarks/${id}/pin`, {
      method: 'PATCH',
    }),
  deleteBookmark: (id: number) =>
    request<{ ok: boolean; id: number }>(`/api/bookmarks/${id}`, {
      method: 'DELETE',
    }),
  createCategory: (title: string, icon = 'folder') =>
    request<{ ok: boolean; category: Category }>('/api/categories', {
      method: 'POST',
      body: JSON.stringify({ title, icon }),
    }),
  renameCategory: (id: string, title: string, icon?: string) =>
    request<{ ok: boolean; category: Category }>(`/api/categories/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ title, icon }),
    }),
  moveCategory: (id: string, direction: 'up' | 'down') =>
    request<{ ok: boolean }>(`/api/categories/${encodeURIComponent(id)}/move`, {
      method: 'PATCH',
      body: JSON.stringify({ direction }),
    }),
  deleteCategory: (id: string) =>
    request<{ ok: boolean; id: string }>(`/api/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  exportData: async (format: 'json' | 'markdown') => {
    const res = await fetch(`/api/transfer/export?format=${format}`, {
      credentials: 'same-origin',
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({})) as { error?: string; code?: string };
      throw new ApiError(data.error || `HTTP ${res.status}`, res.status, data.code);
    }
    const blob = await res.blob();
    const disposition = res.headers.get('content-disposition') || '';
    const match = disposition.match(/filename="([^"]+)"/);
    const filename = match?.[1] || `ticknav-backup.${format === 'markdown' ? 'md' : 'json'}`;
    return { blob, filename };
  },
  importData: (payload: {
    format: ImportFormat;
    content: string;
    mode: ImportMode;
    defaultPublic?: boolean;
  }) =>
    request<{ ok: boolean; stats: ImportStats }>('/api/transfer/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
