import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/global.css';
import App from './App';
import type { NavPayload } from './types';

function readSsrData(): NavPayload | null {
  try {
    const raw = document.getElementById('__TICKNAV_DATA__')?.textContent;
    const parsed = raw ? (JSON.parse(raw) as NavPayload) : null;
    return parsed?.site && Array.isArray(parsed.bookmarks) ? parsed : null;
  } catch {
    return null;
  }
}

const rootEl = document.getElementById('root')!;
const initialData = readSsrData();
const app = (
  <React.StrictMode>
    <App initialData={initialData ?? undefined} />
  </React.StrictMode>
);

if (initialData && rootEl.hasChildNodes()) {
  ReactDOM.hydrateRoot(rootEl, app);
} else {
  ReactDOM.createRoot(rootEl).render(app);
}
