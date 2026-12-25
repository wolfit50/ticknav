import React, { useRef, useState } from 'react';
import { Modal } from '../ui/Modal';
import type { LocaleSetting, TranslateFn } from '../../i18n';
import type { ImportFormat, ImportMode, UserSettings } from '../../types';

export function detectImportFormat(filename: string): ImportFormat | null {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'html';
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'markdown';
  return null;
}

export interface SettingsModalProps {
  open: boolean;
  authenticated: boolean;
  settings: UserSettings;
  importing: boolean;
  onSettingsChange: React.Dispatch<React.SetStateAction<UserSettings>>;
  onExport: (format: 'json' | 'markdown') => void;
  onImport: (
    format: ImportFormat,
    content: string,
    mode: ImportMode,
    defaultPublic: boolean
  ) => Promise<void>;
  onInvalidFile: () => void;
  onClose: () => void;
  t: TranslateFn;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  authenticated,
  settings,
  importing,
  onSettingsChange,
  onExport,
  onImport,
  onInvalidFile,
  onClose,
  t,
}) => {
  const [importMode, setImportMode] = useState<ImportMode>('merge');
  const [defaultPublic, setDefaultPublic] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const format = detectImportFormat(file.name);
    if (!format) {
      onInvalidFile();
      return;
    }

    const content = await file.text();
    await onImport(format, content, importMode, defaultPublic);
  };

  return (
    <Modal
      open={open}
      title={t('modal.settings.title')}
      size="md"
      closeLabel={t('action.close')}
      onClose={onClose}
    >
      <div className="settings-list">
        <div className="setting-item">
          <div>
            <div className="setting-item-label">{t('modal.settings.language')}</div>
            <div className="setting-item-hint">{t('modal.settings.languageHint')}</div>
          </div>
          <select
            className="form-select setting-select"
            value={settings.locale}
            onChange={(e) =>
              onSettingsChange((s) => ({ ...s, locale: e.target.value as LocaleSetting }))
            }
            aria-label={t('modal.settings.language')}
          >
            <option value="auto">{t('modal.settings.langAuto')}</option>
            <option value="zh-CN">{t('modal.settings.langZh')}</option>
            <option value="en">{t('modal.settings.langEn')}</option>
          </select>
        </div>
        <div className="setting-item">
          <div>
            <div className="setting-item-label">{t('modal.settings.hideDesc')}</div>
            <div className="setting-item-hint">{t('modal.settings.hideDescHint')}</div>
          </div>
          <input
            type="checkbox"
            checked={settings.hideDesc}
            onChange={(e) => onSettingsChange((s) => ({ ...s, hideDesc: e.target.checked }))}
          />
        </div>
        <div className="setting-item">
          <div>
            <div className="setting-item-label">{t('modal.settings.openInNewTab')}</div>
            <div className="setting-item-hint">{t('modal.settings.openInNewTabHint')}</div>
          </div>
          <input
            type="checkbox"
            checked={settings.openInNewTab}
            onChange={(e) => onSettingsChange((s) => ({ ...s, openInNewTab: e.target.checked }))}
          />
        </div>
        <div className="setting-item">
          <div>
            <div className="setting-item-label">{t('modal.settings.showPinned')}</div>
            <div className="setting-item-hint">{t('modal.settings.showPinnedHint')}</div>
          </div>
          <input
            type="checkbox"
            checked={settings.showPinned}
            onChange={(e) => onSettingsChange((s) => ({ ...s, showPinned: e.target.checked }))}
          />
        </div>
      </div>

      {authenticated && (
        <div className="transfer-section">
          <div className="transfer-section-header">
            <div className="setting-item-label">{t('transfer.title')}</div>
            <div className="setting-item-hint">{t('transfer.hint')}</div>
          </div>

          <div className="transfer-export-row">
            <button
              type="button"
              className="modal-btn modal-btn-secondary transfer-btn"
              onClick={() => onExport('json')}
            >
              {t('transfer.exportJson')}
            </button>
            <button
              type="button"
              className="modal-btn modal-btn-secondary transfer-btn"
              onClick={() => onExport('markdown')}
            >
              {t('transfer.exportMarkdown')}
            </button>
          </div>

          <div className="transfer-import-box">
            <div className="transfer-mode-row">
              <label className="form-label" htmlFor="import-mode-select">
                {t('transfer.importMode')}
              </label>
              <select
                id="import-mode-select"
                className="form-select setting-select"
                value={importMode}
                onChange={(e) => setImportMode(e.target.value as ImportMode)}
              >
                <option value="merge">{t('transfer.modeMerge')}</option>
                <option value="replace">{t('transfer.modeReplace')}</option>
              </select>
            </div>
            {importMode === 'replace' && (
              <div className="transfer-warning">{t('transfer.replaceWarning')}</div>
            )}
            <label
              className="inline-check"
              style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}
            >
              <input
                type="checkbox"
                checked={defaultPublic}
                onChange={(e) => setDefaultPublic(e.target.checked)}
              />
              <span>{t('transfer.defaultPublic')}</span>
            </label>

            <input
              ref={fileInputRef}
              type="file"
              accept=".html,.htm,.json,.md,.markdown"
              hidden
              onChange={(e) => void handleFileChange(e)}
            />
            <button
              type="button"
              className="modal-btn modal-btn-secondary transfer-upload-btn"
              disabled={importing}
              onClick={() => fileInputRef.current?.click()}
            >
              {importing ? t('transfer.importing') : t('transfer.selectFile')}
            </button>
          </div>
        </div>
      )}

      <div className="modal-actions">
        <button type="button" className="modal-btn modal-btn-primary" onClick={onClose}>
          {t('action.done')}
        </button>
      </div>
    </Modal>
  );
};
