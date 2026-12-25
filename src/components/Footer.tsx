import React from 'react';
import type { TranslateFn } from '../i18n';
import type { SiteConfig } from '../types';

interface FooterProps {
  site: SiteConfig;
  onOpenAbout: () => void;
  t: TranslateFn;
}

export const Footer: React.FC<FooterProps> = ({ site, onOpenAbout, t }) => {
  const year = new Date().getFullYear();
  const copyrightLabel = site.footerCopyright || `© ${year} ${site.title}`;

  return (
    <footer className="site-footer">
      <div className="site-footer-copy">
        {site.footerCopyrightUrl ? (
          <a
            href={site.footerCopyrightUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="site-footer-brand-link"
          >
            {copyrightLabel}
          </a>
        ) : (
          <span>{copyrightLabel}</span>
        )}
      </div>

      <nav className="site-footer-links" aria-label={t('footer.linksAriaLabel')}>
        <button type="button" className="site-footer-link" onClick={onOpenAbout}>
          {t('footer.about')}
        </button>
        {site.footerLinks.map((link) => (
          <a
            key={`${link.label}-${link.href}`}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            className="site-footer-link"
          >
            {link.label}
          </a>
        ))}
      </nav>
    </footer>
  );
};
