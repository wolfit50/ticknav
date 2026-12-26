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
  // 首次渲染固定使用默认配置，与服务端 SSR 输出保持一致以避免水合不匹配
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  // 必须用 state 而非 ref 标记水合完成，防止首帧同一提交中第二个 effect 用默认值覆盖 localStorage
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setSettings(readSettings());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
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
  }, [settings, hydrated]);

  const cycleTheme = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      themeMode: prev.themeMode === 'dark' ? 'light' : prev.themeMode === 'light' ? 'system' : 'dark',
    }));
  }, []);

  return { settings, setSettings, cycleTheme, hydrated };
}
