/**
 * 服务端首屏渲染（SSR）模块
 * 使用 React renderToString 将导航页面直出为完整 HTML，并安全注入水合初始数据
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { App } from '../src/App';
import { createTranslator, type LocaleSetting, type ResolvedLocale } from '../src/i18n';
import type { NavPayload } from '../src/types';
import { escapeHtml } from './validation.js';

export interface SsrInitialState {
  nav: NavPayload;
  locale: ResolvedLocale;
}

/**
 * 结合环境变量默认语言与请求头 Accept-Language 解析首屏语言
 */
export function resolveRequestLocale(
  serverDefault: LocaleSetting,
  acceptLanguage?: string
): ResolvedLocale {
  if (serverDefault === 'zh-CN' || serverDefault === 'en') {
    return serverDefault;
  }
  const raw = (acceptLanguage || '').trim().toLowerCase();
  if (raw) {
    // 取优先级最高的语言前缀（首项），避免因包含 en 而误判 zh-CN,en;q=0.9
    const primary = raw.split(',')[0]?.split(';')[0]?.trim() || '';
    if (primary.startsWith('zh')) return 'zh-CN';
    if (primary) return 'en';
  }
  return 'zh-CN';
}

/**
 * 安全序列化内联 JSON（用于 <script type="application/json">）
 * 转义 < / > / & / 行分隔符，防止书签内容包含 </script> 引发 XSS
 */
export function serializeJsonForScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * 降级壳 HTML 渲染：仅注入站点标题、描述与语言属性（不渲染组件树）
 */
export function renderFallbackIndexHtml(
  rawTemplate: string,
  nav: NavPayload,
  locale: ResolvedLocale
): string {
  const t = createTranslator(locale);
  const { site } = nav;
  const pageTitle = nav.authenticated
    ? site.title
    : `${site.title} - ${site.publicSubtitle || t('site.defaultPublicSubtitle')}`;
  const description = site.description || t('site.defaultDescription', { title: site.title });

  return rawTemplate
    .replace(/<html\s+lang="[^"]*"/, () => `<html lang="${locale}"`)
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(pageTitle)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
      () => `<meta name="description" content="${escapeHtml(description)}" />`
    );
}

/**
 * 执行 SSR 并将应用 HTML 与初始数据注入前端入口模板
 */
export function renderSsrPage(
  rawTemplate: string,
  nav: NavPayload,
  acceptLanguage?: string
): string {
  const locale = resolveRequestLocale(nav.site.defaultLocale, acceptLanguage);
  const baseHtml = renderFallbackIndexHtml(rawTemplate, nav, locale);
  const appHtml = renderToString(
    createElement(App, {
      initialData: nav,
      initialLocale: locale,
    })
  );
  const initialState: SsrInitialState = { nav, locale };
  const dataScript = `<script id="__TICKNAV_DATA__" type="application/json">${serializeJsonForScript(initialState)}</script>`;

  // 使用回调函数作为 replace 参数，避免书签文案中的 $& / $1 等字符被误解析
  return baseHtml
    .replace(/<div\s+id="root">\s*<\/div>/, () => `<div id="root">${appHtml}</div>`)
    .replace(/<\/body>/i, () => `${dataScript}\n  </body>`);
}
