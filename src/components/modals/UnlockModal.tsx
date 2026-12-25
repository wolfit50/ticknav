import React, { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import type { TranslateFn } from '../../i18n';

export const UnlockModal: React.FC<{
  open: boolean;
  error: string;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (password: string) => void;
  t: TranslateFn;
}> = ({ open, error, submitting, onClose, onSubmit, t }) => {
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (open) setPassword('');
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim() || submitting) return;
    onSubmit(password);
  };

  return (
    <Modal
      open={open}
      title={t('modal.unlock.title')}
      size="sm"
      closeLabel={t('action.close')}
      onClose={onClose}
    >
      <form className="modal-form" onSubmit={handleSubmit}>
        <div className="form-item">
          <label className="form-label" htmlFor="unlock-pwd">
            {t('modal.unlock.label')}
          </label>
          <input
            id="unlock-pwd"
            type="password"
            autoComplete="current-password"
            className="form-input"
            autoFocus
            placeholder={t('modal.unlock.placeholder')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error && <span style={{ color: '#f87171', fontSize: '0.82rem' }}>{error}</span>}
        </div>
        <div className="modal-actions">
          <button type="button" className="modal-btn modal-btn-secondary" onClick={onClose}>
            {t('action.cancel')}
          </button>
          <button type="submit" className="modal-btn modal-btn-primary" disabled={submitting}>
            {submitting ? t('action.verifying') : t('action.unlock')}
          </button>
        </div>
      </form>
    </Modal>
  );
};
