import { describe, expect, it } from 'vitest';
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
