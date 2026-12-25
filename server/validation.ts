/**
 * 安全校验与文本转义工具
 * 负责验证书签 URL、自定义图标地址及服务端 HTML 注入转义，防止 XSS 与路径穿越
 */

/**
 * 校验外部链接仅允许 http:// 或 https:// 协议，拦截 javascript: / data: 等危险协议
 */
export function isSafeHttpUrl(raw: string): boolean {
  const value = raw.trim();
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * 校验书签图标路径：允许留空、安全的本地相对路径（/icons/ 或 /favicons/），或 http(s) URL
 */
export function isSafeIconUrl(raw: string): boolean {
  const value = raw.trim();
  if (!value) return true;
  if (value.startsWith('/icons/') || value.startsWith('/favicons/')) {
    return !value.includes('..') && !value.includes('\\');
  }
  return isSafeHttpUrl(value);
}

/**
 * 转义 HTML 特殊字符，用于安全注入 index.html 的标题与描述
 */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
