import { useSyncExternalStore } from 'react';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'growthtimer.theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

export const isThemePreference = (value: unknown): value is ThemePreference =>
  value === 'system' || value === 'light' || value === 'dark';

/** What is actually shown: a choice wins, otherwise the system's. */
export const resolveTheme = (preference: ThemePreference, systemPrefersDark: boolean): ResolvedTheme =>
  preference === 'system' ? (systemPrefersDark ? 'dark' : 'light') : preference;

export const loadThemePreference = (): ThemePreference => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isThemePreference(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
};

const systemPrefersDark = (): boolean => window.matchMedia?.(DARK_QUERY).matches ?? false;

let preference: ThemePreference = 'system';
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** `data-theme` on <html> drives tokens.css; with the system theme the attribute is absent. */
const apply = (value: ThemePreference) => {
  if (value === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = value;
};

/** Call once before the first render, so the page never flashes the wrong theme. */
export const initTheme = () => {
  preference = loadThemePreference();
  apply(preference);
  window.matchMedia?.(DARK_QUERY).addEventListener?.('change', notify);
};

export const setThemePreference = (value: ThemePreference) => {
  preference = value;
  apply(value);
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // The choice still applies for this run.
  }
  notify();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useThemePreference = (): ThemePreference => useSyncExternalStore(subscribe, () => preference);

/** The theme in effect (light or dark); re-renders when the user or the system changes it. */
export const useResolvedTheme = (): ResolvedTheme =>
  useSyncExternalStore(subscribe, () => resolveTheme(preference, systemPrefersDark()));

/** Colours for canvas charts, which cannot read CSS variables by themselves. */
export const chartPalette = (theme: ResolvedTheme) =>
  theme === 'dark'
    ? {
        text: '#f1f3f5',
        muted: '#a3acb8',
        grid: 'rgba(255,255,255,0.08)',
        tooltipBg: '#2a3039',
        tooltipText: '#f1f3f5',
        /** The card the chart sits on: separates doughnut slices without a white ring. */
        surface: '#1e232a',
        accent: '#6b9bff',
        categorical: ['#6b9bff', '#5bbd63', '#f5b301', '#c084fc', '#f97316', '#22d3ee', '#f472b6', '#a3acb8'],
      }
    : {
        text: '#1a2330',
        muted: '#5d6877',
        grid: 'rgba(20,30,50,0.08)',
        tooltipBg: '#1f2733',
        tooltipText: '#ffffff',
        surface: '#ffffff',
        accent: '#2563eb',
        categorical: ['#2563eb', '#2e7d32', '#d99a00', '#9333ea', '#ea580c', '#0891b2', '#db2777', '#64748b'],
      };
