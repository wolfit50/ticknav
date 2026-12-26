/**
 * 服务端公开页首屏渲染（SSR）模块
 * 使用 React renderToString 将公开导航直出为完整 HTML，并安全注入水合初始数据
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { App } from '../src/App';
import { createTranslator } from '../src/i18n';
import type { NavPayload } from '../src/types';
import { escapeHtml } from './validation.js';

/** 安全序列化内联 JSON，防止书签内容包含 </script> 等字符引发 XSS */
export function serializeJsonForScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/** 渲染公开导航页完整 HTML，并注入 #root 与 __TICKNAV_DATA__ */
export function renderPublicSsrHtml(rawTemplate: string, nav: NavPayload): string {
  const locale = nav.site.defaultLocale === 'en' ? 'en' : 'zh-CN';
  const t = createTranslator(locale);
  const { site } = nav;
  const pageTitle = `${site.title} - ${site.publicSubtitle || t('site.defaultPublicSubtitle')}`;
  const description = site.description || t('site.defaultDescription', { title: site.title });
  const appHtml = renderToString(createElement(App, { initialData: nav }));
  const dataScript = `<script id="__TICKNAV_DATA__" type="application/json">${serializeJsonForScript(nav)}</script>`;

  // 使用回调函数作为 replace 参数，避免书签文案中的 $& / $1 被正则误解析
  return rawTemplate
    .replace(/<html\s+lang="[^"]*"/, () => `<html lang="${locale}"`)
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(pageTitle)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
      () => `<meta name="description" content="${escapeHtml(description)}" />`
    )
    .replace(/<div\s+id="root">\s*<\/div>/, () => `<div id="root">${appHtml}</div>`)
    .replace(/<\/body>/i, () => `${dataScript}\n  </body>`);
}
