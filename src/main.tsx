import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/global.css';
import App from './App';
import type { ResolvedLocale } from './i18n';
import type { NavPayload } from './types';

interface SsrInitialState {
  nav: NavPayload;
  locale: ResolvedLocale;
}

function readSsrInitialState(): SsrInitialState | null {
  const el = document.getElementById('__TICKNAV_DATA__');
  if (!el?.textContent) return null;
  try {
    const parsed = JSON.parse(el.textContent) as Partial<SsrInitialState>;
    if (parsed && parsed.nav && typeof parsed.nav === 'object') {
      return {
        nav: parsed.nav,
        locale: parsed.locale === 'en' ? 'en' : 'zh-CN',
      };
    }
  } catch {}
  return null;
}

const rootEl = document.getElementById('root')!;
const ssrState = readSsrInitialState();

if (ssrState) {
  // 服务端已直出首屏 DOM，使用 hydrateRoot 接管事件绑定
  ReactDOM.hydrateRoot(
    rootEl,
    <React.StrictMode>
      <App initialData={ssrState.nav} initialLocale={ssrState.locale} />
    </React.StrictMode>
  );
} else {
  // 本地 Vite 开发模式等无 SSR 注入场景，回退为标准客户端渲染
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}
