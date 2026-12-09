import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SETTINGS_STORAGE_KEY, useRaceSettings } from './useRaceSettings.js';

describe('useRaceSettings (Stage 7.7)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('persists theme switch, font size, and sound toggle across remounts', () => {
    const onPersist = vi.fn();
    const { result, unmount } = renderHook(() => useRaceSettings({ onPersist }));

    expect(result.current.themes.length).toBeGreaterThanOrEqual(3);
    expect(result.current.theme).toBe('arcade-clean');

    act(() => {
      result.current.setTheme('midnight-cyan');
      result.current.setFontSize(26);
      result.current.toggleSound();
    });

    expect(document.documentElement.dataset.theme).toBe('midnight-cyan');
    expect(onPersist).toHaveBeenLastCalledWith({
      theme: 'midnight-cyan',
      fontSize: 26,
      sound: true,
    });

    const stored = JSON.parse(window.localStorage.getItem(SETTINGS_STORAGE_KEY));
    expect(stored).toEqual({
      theme: 'midnight-cyan',
      fontSize: 26,
      sound: true,
    });

    unmount();

    const { result: remounted } = renderHook(() => useRaceSettings());
    expect(remounted.current.theme).toBe('midnight-cyan');
    expect(remounted.current.fontSize).toBe(26);
    expect(remounted.current.sound).toBe(true);
  });
});
