import { useCallback, useEffect, useState } from 'react';
import type { UserSettings } from '../types';

const SETTINGS_KEY = 'ticknav_user_settings';

const DEFAULT_SETTINGS: UserSettings = {
  hideDesc: false,
  openInNewTab: true,
  showPinned: true,
  themeMode: 'dark',
  locale: 'auto',
};

function readSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        locale:
          parsed.locale === 'zh-CN' || parsed.locale === 'en' || parsed.locale === 'auto'
            ? parsed.locale
            : 'auto',
      };
    }
  } catch {}
  return { ...DEFAULT_SETTINGS };
}

export function useSettings() {
  const [settings, setSettings] = useState<UserSettings>(readSettings);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {}
    document.documentElement.classList.toggle('hide-bookmark-desc', settings.hideDesc);
    document.documentElement.classList.toggle('hide-pinned-section', !settings.showPinned);

    const resolveAndApplyTheme = () => {
      const effective =
        settings.themeMode === 'system'
          ? window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
          : settings.themeMode;
      document.documentElement.setAttribute('data-theme', effective);
      document
        .getElementById('meta-theme-color')
        ?.setAttribute('content', effective === 'dark' ? '#071018' : '#f2f7fa');
    };

    resolveAndApplyTheme();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', resolveAndApplyTheme);
    return () => mq.removeEventListener('change', resolveAndApplyTheme);
  }, [settings]);

  const cycleTheme = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      themeMode: prev.themeMode === 'dark' ? 'light' : prev.themeMode === 'light' ? 'system' : 'dark',
    }));
  }, []);

  return { settings, setSettings, cycleTheme };
}
