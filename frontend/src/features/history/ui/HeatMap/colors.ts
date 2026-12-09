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

/** Each step of the palette is this many minutes of work in a day. */
export const MINUTES_PER_STEP = 70;

/** Samples shown in the legend, from "less" to "more". */
export const LEGEND_MINUTES = [0, 70, 140, 210, 280, 420] as const;

export const colorFor = (minutes: number): string => {
  if (minutes <= 0) return PALETTE[0];
  return PALETTE[Math.min(Math.floor(minutes / MINUTES_PER_STEP) + 1, PALETTE.length - 1)];
};
