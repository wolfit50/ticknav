import React from 'react';
import { Modal } from '../ui/Modal';
import type { TranslateFn } from '../../i18n';
import type { SiteConfig } from '../../types';

export const AboutModal: React.FC<{
  open: boolean;
  site: SiteConfig;
  description: string;
  publicSubtitle: string;
  authenticated: boolean;
  bookmarkCount: number;
  categoryCount: number;
  onClose: () => void;
  t: TranslateFn;
}> = ({
  open,
  site,
  description,
  publicSubtitle,
  authenticated,
  bookmarkCount,
  categoryCount,
  onClose,
  t,
}) => {
  const scope = authenticated ? t('modal.about.scopeAll') : publicSubtitle;
  return (
    <Modal
      open={open}
      title={t('modal.about.title', { title: site.title })}
      size="sm"
      closeLabel={t('action.close')}
      onClose={onClose}
    >
      <div className="about-body">
        <p className="about-desc">{description}</p>
        <div className="about-meta-list">
          <div className="about-meta-row">
            <span className="about-meta-label">{t('modal.about.countLabel')}</span>
            <span className="about-meta-value">
              {t('modal.about.countValue', {
                scope,
                bookmarks: bookmarkCount,
                categories: categoryCount,
              })}
            </span>
          </div>
          <div className="about-meta-row">
            <span className="about-meta-label">{t('modal.about.shortcutsLabel')}</span>
            <span className="about-meta-value about-shortcuts">
              <kbd className="kbd-chip">/</kbd> {t('modal.about.shortcutSearch')}
              {!authenticated && (
                <>
                  <kbd className="kbd-chip">L</kbd> {t('modal.about.shortcutUnlock')}
                </>
              )}
              <kbd className="kbd-chip">S</kbd> {t('modal.about.shortcutSettings')}
              <kbd className="kbd-chip">Esc</kbd> {t('modal.about.shortcutClose')}
            </span>
          </div>
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="modal-btn modal-btn-primary" onClick={onClose}>
          {t('action.gotIt')}
        </button>
      </div>
    </Modal>
  );
};
