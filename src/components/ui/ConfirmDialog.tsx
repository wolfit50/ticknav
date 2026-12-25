import React from 'react';
import { Modal } from './Modal';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  confirmLabel: string;
  cancelLabel: string;
  closeLabel: string;
  variant?: 'danger' | 'primary';
  onClose: () => void;
  onConfirm: () => void;
  children: React.ReactNode;
}

/**
 * 纯 UI 通用确认对话框原语（支持 danger / primary 两种确认样式）
 */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  confirmLabel,
  cancelLabel,
  closeLabel,
  variant = 'danger',
  onClose,
  onConfirm,
  children,
}) => (
  <Modal open={open} title={title} size="sm" closeLabel={closeLabel} onClose={onClose}>
    <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>{children}</div>
    <div className="modal-actions">
      <button type="button" className="modal-btn modal-btn-secondary" onClick={onClose}>
        {cancelLabel}
      </button>
      <button
        type="button"
        className={`modal-btn ${variant === 'danger' ? 'modal-btn-danger' : 'modal-btn-primary'}`}
        onClick={onConfirm}
      >
        {confirmLabel}
      </button>
    </div>
  </Modal>
);
