import { describe, expect, it } from 'vitest';
import { PALETTE, colorFor } from './colors';
import { formatDay, formatDuration } from './format';

describe('formatDuration', () => {
  it.each([
    [0, '0m'],
    [45, '45m'],
    [60, '1h'],
    [120, '2h'],
    [150, '2h 30m'],
    [61, '1h 1m'],
  ])('%i minutes -> %s', (minutes, expected) => {
    expect(formatDuration(minutes)).toBe(expected);
  });
});

describe('formatDay', () => {
  it('writes the weekday and the full date of a local day', () => {
    expect(formatDay('2025-08-27')).toBe('Wednesday, August 27, 2025');
    expect(formatDay('2025-01-01')).toBe('Wednesday, January 1, 2025');
  });
});

describe('colorFor', () => {
  it('uses the empty colour for no activity (and for nonsense below zero)', () => {
    expect(colorFor(0)).toBe(PALETTE[0]);
    expect(colorFor(-5)).toBe(PALETTE[0]);
  });

  it('moves one step up every 70 minutes', () => {
    expect(colorFor(1)).toBe(PALETTE[1]);
    expect(colorFor(69)).toBe(PALETTE[1]);
    expect(colorFor(70)).toBe(PALETTE[2]);
    expect(colorFor(139)).toBe(PALETTE[2]);
    expect(colorFor(140)).toBe(PALETTE[3]);
  });

  it('tops out at the last colour', () => {
    expect(colorFor(100000)).toBe(PALETTE[PALETTE.length - 1]);
  });
});
