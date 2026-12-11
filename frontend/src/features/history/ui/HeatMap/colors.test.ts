import { describe, expect, it } from 'vitest';
import { MINUTES_PER_STEP, colorFor, paletteFor } from './colors';

describe.each(['dark', 'light'] as const)('colorFor (%s)', (theme) => {
  const palette = paletteFor(theme);

  it('uses the empty colour for no activity (and for nonsense below zero)', () => {
    expect(colorFor(0, theme)).toBe(palette[0]);
    expect(colorFor(-5, theme)).toBe(palette[0]);
  });

  it('shows a single short or default-length session as the first tinted step, never as empty', () => {
    for (const minutes of [1, 25, 50, MINUTES_PER_STEP]) {
      expect(colorFor(minutes, theme)).toBe(palette[1]);
    }
    expect(palette[1]).not.toBe(palette[0]);
  });

  it('moves one step up for every extra block of minutes', () => {
    expect(colorFor(MINUTES_PER_STEP + 1, theme)).toBe(palette[2]);
    expect(colorFor(MINUTES_PER_STEP * 2, theme)).toBe(palette[2]);
    expect(colorFor(MINUTES_PER_STEP * 2 + 1, theme)).toBe(palette[3]);
  });

  it('tops out at the last colour', () => {
    expect(colorFor(100000, theme)).toBe(palette[palette.length - 1]);
  });

  it('reaches every colour of the palette, so a legend built from it explains every cell', () => {
    const reached = new Set(
      Array.from({ length: palette.length * MINUTES_PER_STEP }, (_, minutes) => colorFor(minutes, theme))
    );
    expect([...reached].sort()).toEqual([...palette].sort());
  });
});
