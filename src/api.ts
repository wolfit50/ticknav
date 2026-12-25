import type { Bookmark, BookmarkFormPayload, Category, NavPayload } from './types';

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
    throw new Error((data as { error?: string }).error || `请求失败 (${res.status})`);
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
};
