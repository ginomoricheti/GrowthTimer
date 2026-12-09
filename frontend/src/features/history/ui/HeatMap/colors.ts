/** Cell colours from "no activity" up to "a lot". */
export const PALETTE = [
  'rgba(255, 255, 255, 0.03)',
  '#2a2a2a',
  '#1b4332',
  '#2d5a3d',
  '#40916c',
  '#52b788',
  '#74c69d',
] as const;

/** On a light card more work reads as darker, so the ramp runs light to dark. */
const PALETTE_LIGHT = ['rgba(20, 30, 50, 0.05)', '#dfe5ea', '#b7e4c7', '#95d5b2', '#74c69d', '#40916c', '#1b4332'] as const;

/** Each step of the palette is this many minutes of work in a day. */
export const MINUTES_PER_STEP = 70;

/** Samples shown in the legend, from "less" to "more". */
export const LEGEND_MINUTES = [0, 70, 140, 210, 280, 420] as const;

export const colorFor = (minutes: number, theme: 'light' | 'dark' = 'dark'): string => {
  const palette = theme === 'light' ? PALETTE_LIGHT : PALETTE;
  if (minutes <= 0) return palette[0];
  return palette[Math.min(Math.floor(minutes / MINUTES_PER_STEP) + 1, palette.length - 1)];
};
