import React, { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { IconPickerGrid } from '../Icons';
import type { TranslateFn } from '../../i18n';
import type { Category } from '../../types';

export const CategoryEditModal: React.FC<{
  target: Category | null;
  onClose: () => void;
  onSubmit: (id: string, title: string, icon: string) => void;
  t: TranslateFn;
}> = ({ target, onClose, onSubmit, t }) => {
  const [title, setTitle] = useState(target?.title ?? '');
  const [icon, setIcon] = useState(target?.icon || 'folder');

  useEffect(() => {
    if (!target) return;
    setTitle(target.title);
    setIcon(target.icon || 'folder');
  }, [target]);

  if (!target) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onSubmit(target.id, trimmed, icon);
  };

  return (
    <Modal
      open
      title={t('modal.category.editTitle')}
      size="sm"
      closeLabel={t('action.close')}
      onClose={onClose}
    >
      <form className="modal-form" onSubmit={handleSubmit}>
        <div className="form-item">
          <label className="form-label" htmlFor="rename-cat-input">
            {t('modal.category.name')}
          </label>
          <input
            id="rename-cat-input"
            type="text"
            className="form-input"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div className="form-item">
          <label className="form-label">{t('modal.bookmark.categoryIcon')}</label>
          <IconPickerGrid value={icon} onChange={setIcon} t={t} />
        </div>
        <div className="modal-actions">
          <button type="button" className="modal-btn modal-btn-secondary" onClick={onClose}>
            {t('action.cancel')}
          </button>
          <button type="submit" className="modal-btn modal-btn-primary">
            {t('action.save')}
          </button>
        </div>
      </form>
    </Modal>
  );
};
