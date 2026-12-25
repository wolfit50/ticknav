import React, { useEffect, useMemo, useState } from 'react';
import type { Bookmark } from '../types';

function getInitialsSvgUri(name: string): string {
  const char = (name.trim()[0] || '✦').toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#0284c7"/><stop offset="100%" stop-color="#06b6d4"/></linearGradient></defs><rect width="48" height="48" rx="12" fill="url(#g)"/><text x="50%" y="54%" font-family="system-ui,-apple-system,sans-serif" font-size="22" font-weight="700" fill="#ffffff" text-anchor="middle" dominant-baseline="middle">${char}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const BookmarkCard: React.FC<{
  item: Bookmark;
  openInNewTab: boolean;
  canManage: boolean;
  onContextMenu: (e: React.MouseEvent, item: Bookmark) => void;
}> = React.memo(({ item, openInNewTab, canManage, onContextMenu }) => {
  const fallback = useMemo(() => getInitialsSvgUri(item.title), [item.title]);
  const [src, setSrc] = useState<string>(item.iconUrl || fallback);

  useEffect(() => {
    setSrc(item.iconUrl || fallback);
  }, [item.iconUrl, fallback]);

  return (
    <a
      href={item.url}
      target={openInNewTab ? '_blank' : '_self'}
      rel="noopener noreferrer"
      className="bookmark-card"
      title={`${item.title}${item.desc ? ` - ${item.desc}` : ''}`}
      onContextMenu={canManage ? (e) => onContextMenu(e, item) : undefined}
    >
      <div className="bookmark-icon-box">
        <img
          src={src}
          alt={item.title}
          className="bookmark-favicon"
          loading="lazy"
          decoding="async"
          onError={() => {
            if (src !== fallback) setSrc(fallback);
          }}
        />
      </div>
      <div className="bookmark-info">
        <span className="bookmark-title">{item.title}</span>
        {item.desc && <span className="bookmark-desc">{item.desc}</span>}
      </div>
    </a>
  );
});
