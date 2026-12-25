import React from 'react';

export interface ModalProps {
  open: boolean;
  title: string;
  size?: 'sm' | 'md';
  closeLabel: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * 纯 UI 对话框外壳原语：仅负责遮罩、面板尺寸、无障碍角色与标题栏，零业务耦合
 */
export const Modal: React.FC<ModalProps> = ({
  open,
  title,
  size = 'sm',
  closeLabel,
  onClose,
  children,
}) => {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className={`modal-panel modal-card-${size}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="modal-header">
          <h3 className="modal-title">{title}</h3>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label={closeLabel}
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};
