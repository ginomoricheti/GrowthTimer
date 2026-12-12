import { describe, expect, it } from 'vitest';
import { HOURS, hourLabel, intensity, minutesGrid, WEEKDAYS } from './timeOfDay';

describe('minutesGrid', () => {
  it('has a row per weekday, Monday first, and a column per hour', () => {
    const grid = minutesGrid([]);

    expect(grid).toHaveLength(WEEKDAYS.length);
    expect(grid.every((row) => row.length === HOURS.length && row.every((minutes) => minutes === 0))).toBe(true);
    expect(WEEKDAYS[0]).toBe('Monday');
  });

  it('puts the minutes in their weekday and hour and adds what shares a cell', () => {
    const grid = minutesGrid([
      { weekday: 0, hour: 9, minutes: 25, sessions: 1 },
      { weekday: 0, hour: 9, minutes: 30, sessions: 1 },
      { weekday: 6, hour: 23, minutes: 45, sessions: 1 },
    ]);

    expect(grid[0][9]).toBe(55);
    expect(grid[6][23]).toBe(45);
    expect(grid[0][10]).toBe(0);
  });

  it('ignores a cell that does not fit the grid', () => {
    const grid = minutesGrid([
      { weekday: 7, hour: 9, minutes: 25, sessions: 1 },
      { weekday: 0, hour: 24, minutes: 25, sessions: 1 },
    ]);

    expect(grid.flat().every((minutes) => minutes === 0)).toBe(true);
  });
});

describe('intensity', () => {
  it('is 0 for nothing, 1 for the busiest hour and in between for the rest', () => {
    expect(intensity(0, 100)).toBe(0);
    expect(intensity(100, 100)).toBe(1);
    expect(intensity(50, 100)).toBe(0.5);
  });

  it('keeps a quiet hour with work visible', () => {
    expect(intensity(1, 1000)).toBeGreaterThan(0.1);
  });

  it('is 0 when there is no busiest hour', () => {
    expect(intensity(10, 0)).toBe(0);
  });
});

describe('hourLabel', () => {
  it('writes the hour on the 24-hour clock', () => {
    expect(hourLabel(9)).toBe('9:00');
    expect(hourLabel(0)).toBe('0:00');
  });
});
