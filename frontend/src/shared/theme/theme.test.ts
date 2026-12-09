import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import {
  chartPalette,
  initTheme,
  isThemePreference,
  loadThemePreference,
  resolveTheme,
  setThemePreference,
  useResolvedTheme,
  useThemePreference,
} from './theme';

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  initTheme();
});
afterEach(() => vi.unstubAllGlobals());

describe('resolveTheme', () => {
  it('follows the system unless the user chose', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });

  it('a choice wins over the system', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});

describe('preference', () => {
  it('is the system theme by default', () => {
    expect(loadThemePreference()).toBe('system');
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it('ignores a stored value that is not a theme', () => {
    localStorage.setItem('growthtimer.theme', 'neon');
    expect(loadThemePreference()).toBe('system');
    expect(isThemePreference('neon')).toBe(false);
  });

  it('is remembered, applied to the page and restored on the next start', () => {
    setThemePreference('dark');

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('growthtimer.theme')).toBe('dark');

    delete document.documentElement.dataset.theme;
    initTheme();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('goes back to following the system by removing the override', () => {
    setThemePreference('light');
    setThemePreference('system');

    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it('re-renders whoever reads it when it changes', () => {
    const { result } = renderHook(() => ({ preference: useThemePreference(), resolved: useResolvedTheme() }));
    expect(result.current).toEqual({ preference: 'system', resolved: 'light' });

    act(() => setThemePreference('dark'));

    expect(result.current).toEqual({ preference: 'dark', resolved: 'dark' });
  });

  it('keeps working when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });

    expect(() => setThemePreference('dark')).not.toThrow();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});

describe('chartPalette', () => {
  it('has readable text for each theme', () => {
    expect(chartPalette('dark').text).toBe('#f1f3f5');
    expect(chartPalette('light').text).toBe('#1a2330');
  });
});
