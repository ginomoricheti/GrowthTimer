export type HeatMapTheme = 'light' | 'dark';

/** Index 0 is "no activity"; every later entry is one visibly tinted step up. */
const PALETTES: Record<HeatMapTheme, readonly string[]> = {
  dark: ['rgba(255, 255, 255, 0.03)', '#1b4332', '#2d5a3d', '#40916c', '#52b788', '#74c69d'],
  // On a light card more work reads as darker, so the ramp runs light to dark.
  light: ['rgba(20, 30, 50, 0.05)', '#b7e4c7', '#95d5b2', '#74c69d', '#40916c', '#1b4332'],
};

/** Each step above "no activity" covers this many minutes of work in a day. */
export const MINUTES_PER_STEP = 60;

/** Every colour of the ramp, from "less" to "more". The legend draws all of them. */
export const paletteFor = (theme: HeatMapTheme = 'dark'): readonly string[] => PALETTES[theme];

/** Any activity gets at least the first tinted step, so a single session never looks like an empty day. */
export const colorFor = (minutes: number, theme: HeatMapTheme = 'dark'): string => {
  const palette = PALETTES[theme];
  if (minutes <= 0) return palette[0];
  return palette[Math.min(Math.ceil(minutes / MINUTES_PER_STEP), palette.length - 1)];
};
