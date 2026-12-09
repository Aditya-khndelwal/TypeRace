import { useCallback, useEffect, useState } from 'react';
import { applyTheme, THEME_LIST, THEMES } from '../themes.js';

export const SETTINGS_STORAGE_KEY = 'typerace:settings';

const DEFAULT_SETTINGS = {
  theme: 'arcade-clean',
  fontSize: 24,
  sound: false,
};

function readStoredSettings() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return DEFAULT_SETTINGS;
  }
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      theme: THEMES[parsed?.theme] ? parsed.theme : DEFAULT_SETTINGS.theme,
      fontSize: Math.min(30, Math.max(20, Number(parsed?.fontSize) || DEFAULT_SETTINGS.fontSize)),
      sound: Boolean(parsed?.sound),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/**
 * Persists user typing preferences (theme, fontSize, keypress sound) in localStorage
 * and optionally syncs with an external user-settings handler.
 */
export function useRaceSettings({ onPersist } = {}) {
  const [settings, setSettings] = useState(() => readStoredSettings());

  useEffect(() => {
    applyTheme(settings.theme);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
      } catch {
        // Ignore storage quota errors
      }
    }
    onPersist?.(settings);
  }, [settings, onPersist]);

  const setTheme = useCallback((themeId) => {
    setSettings((prev) => ({
      ...prev,
      theme: THEMES[themeId] ? themeId : prev.theme,
    }));
  }, []);

  const setFontSize = useCallback((size) => {
    const clamped = Math.min(30, Math.max(20, Number(size) || 24));
    setSettings((prev) => ({ ...prev, fontSize: clamped }));
  }, []);

  const toggleSound = useCallback(() => {
    setSettings((prev) => ({ ...prev, sound: !prev.sound }));
  }, []);

  return {
    theme: settings.theme,
    fontSize: settings.fontSize,
    sound: settings.sound,
    themes: THEME_LIST,
    setTheme,
    setFontSize,
    toggleSound,
  };
}

export default useRaceSettings;
