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

/**
 * 反转义常见 HTML 实体，用于解析浏览器导出的 Netscape HTML 书签文件
 */
export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#([0-9]+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/**
 * 归一化 URL 用于合并导入去重（忽略大小写域名、末尾多余斜杠与空查询）
 */
export function normalizeUrlForDedup(raw: string): string {
  const trimmed = raw.trim();
  try {
    const u = new URL(trimmed);
    const protocol = u.protocol.toLowerCase();
    const host = u.hostname.toLowerCase();
    const defaultPort = (protocol === 'http:' && u.port === '80') || (protocol === 'https:' && u.port === '443');
    const port = u.port && !defaultPort ? `:${u.port}` : '';
    const pathname = u.pathname.length > 1 ? u.pathname.replace(/\/+$/, '') : u.pathname;
    return `${protocol}//${host}${port}${pathname}${u.search}${u.hash}`;
  } catch {
    return trimmed.toLowerCase().replace(/\/+$/, '');
  }
}
