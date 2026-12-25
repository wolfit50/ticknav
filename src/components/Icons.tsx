import React from 'react';
import type { MessageKey, TranslateFn } from '../i18n';

export const CATEGORY_ICON_OPTIONS: { key: string; labelKey: MessageKey }[] = [
  { key: 'star', labelKey: 'icon.star' },
  { key: 'server', labelKey: 'icon.server' },
  { key: 'cpu', labelKey: 'icon.cpu' },
  { key: 'sparkles', labelKey: 'icon.sparkles' },
  { key: 'code', labelKey: 'icon.code' },
  { key: 'image', labelKey: 'icon.image' },
  { key: 'film', labelKey: 'icon.film' },
  { key: 'book-open', labelKey: 'icon.book-open' },
  { key: 'grid', labelKey: 'icon.grid' },
  { key: 'globe', labelKey: 'icon.globe' },
  { key: 'bookmark', labelKey: 'icon.bookmark' },
  { key: 'folder', labelKey: 'icon.folder' },
];

export const CategoryIcon: React.FC<{ name?: string; size?: number }> = ({ name = 'folder', size = 18 }) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };

  switch (name) {
    case 'star':
      return <svg {...common}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>;
    case 'server':
      return <svg {...common}><rect x="2" y="2" width="20" height="8" rx="2" /><rect x="2" y="14" width="20" height="8" rx="2" /><line x1="6" y1="6" x2="6.01" y2="6" /><line x1="6" y1="18" x2="6.01" y2="18" /></svg>;
    case 'cpu':
      return <svg {...common}><rect x="4" y="4" width="16" height="16" rx="2" /><rect x="9" y="9" width="6" height="6" /><line x1="9" y1="1" x2="9" y2="4" /><line x1="15" y1="1" x2="15" y2="4" /><line x1="9" y1="20" x2="9" y2="23" /><line x1="15" y1="20" x2="15" y2="23" /><line x1="20" y1="9" x2="23" y2="9" /><line x1="20" y1="14" x2="23" y2="14" /><line x1="1" y1="9" x2="4" y2="9" /><line x1="1" y1="14" x2="4" y2="14" /></svg>;
    case 'sparkles':
      return <svg {...common}><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" /><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z" /></svg>;
    case 'code':
      return <svg {...common}><polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" /></svg>;
    case 'image':
      return <svg {...common}><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>;
    case 'film':
      return <svg {...common}><rect x="2" y="2" width="20" height="20" rx="2.18" /><line x1="7" y1="2" x2="7" y2="22" /><line x1="17" y1="2" x2="17" y2="22" /><line x1="2" y1="12" x2="22" y2="12" /><line x1="2" y1="7" x2="7" y2="7" /><line x1="2" y1="17" x2="7" y2="17" /><line x1="17" y1="17" x2="22" y2="17" /><line x1="17" y1="7" x2="22" y2="7" /></svg>;
    case 'book-open':
      return <svg {...common}><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" /></svg>;
    case 'grid':
      return <svg {...common}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /></svg>;
    case 'globe':
      return <svg {...common}><circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></svg>;
    case 'bookmark':
      return <svg {...common}><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></svg>;
    default:
      return <svg {...common}><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /></svg>;
  }
};

export const IconPickerGrid: React.FC<{
  value: string;
  onChange: (icon: string) => void;
  t: TranslateFn;
}> = ({ value, onChange, t }) => (
  <div className="icon-picker-grid">
    {CATEGORY_ICON_OPTIONS.map((opt) => {
      const label = t(opt.labelKey);
      return (
        <button
          key={opt.key}
          type="button"
          className={`icon-picker-btn ${value === opt.key ? 'active' : ''}`}
          title={label}
          aria-label={label}
          onClick={() => onChange(opt.key)}
        >
          <CategoryIcon name={opt.key} size={16} />
        </button>
      );
    })}
  </div>
);

export const BrandLogo: React.FC = () => (
  <div className="brand-logo" aria-hidden="true">
    <svg width="40" height="40" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="navBrandGrad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="12" fill="url(#navBrandGrad)" />
      <path d="M24 10.5A13.5 13.5 0 1 0 37.5 24" stroke="white" strokeWidth="3.6" strokeLinecap="round" />
      <circle cx="34" cy="14" r="2.4" fill="#e0f2fe" />
      <path d="M24 24L32.8 15.2" stroke="white" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="24" cy="24" r="3" fill="white" />
    </svg>
  </div>
);
