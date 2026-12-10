import { describe, expect, it } from 'vitest';
import { BOX, CANVAS_HEIGHT, CANVAS_WIDTH, CELL, cellPosition, findCellAt } from './layout';

const everyDayOf = (year: number) => {
  const days: Date[] = [];
  for (let d = new Date(year, 0, 1); d.getFullYear() === year; d.setDate(d.getDate() + 1)) days.push(new Date(d));
  return days;
};

describe('cellPosition', () => {
  it('puts the first and last day of 2025 where the weekday and month say', () => {
    // Jan 1, 2025 is a Wednesday (row 3) in the first column of January.
    expect(cellPosition(new Date(2025, 0, 1))).toEqual({ x: 25, y: 47 });
    // Dec 31, 2025 is also a Wednesday, in the fifth column of December's block.
    expect(cellPosition(new Date(2025, 11, 31))).toEqual({ x: 754, y: 47 });
  });

  it('gives every day of a year (leap years too) its own cell inside the canvas', () => {
    for (const year of [2024, 2025]) {
      const seen = new Set<string>();

      for (const day of everyDayOf(year)) {
        const { x, y } = cellPosition(day);
        expect(x).toBeGreaterThanOrEqual(0);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(x + BOX).toBeLessThanOrEqual(CANVAS_WIDTH);
        expect(y + BOX).toBeLessThanOrEqual(CANVAS_HEIGHT);
        seen.add(`${x},${y}`);
      }

      expect(seen.size).toBe(everyDayOf(year).length);
    }
  });

  it('keeps a week in one column: the same week has the same x, the weekday sets y', () => {
    const sunday = cellPosition(new Date(2025, 7, 24));
    const saturday = cellPosition(new Date(2025, 7, 30));

    expect(saturday.x).toBe(sunday.x);
    expect(saturday.y).toBeGreaterThan(sunday.y);
  });
});

describe('findCellAt', () => {
  const cells = [
    { id: 'a', x: 10, y: 10 },
    { id: 'b', x: 10 + CELL, y: 10 },
  ];

  it('finds the cell under a point, edges included', () => {
    expect(findCellAt(cells, 12, 12)?.id).toBe('a');
    expect(findCellAt(cells, 10, 10)?.id).toBe('a');
    expect(findCellAt(cells, 10 + CELL + 1, 11)?.id).toBe('b');
  });

  it('keeps the gap after a cell on that cell, so crossing it never drops the highlight', () => {
    expect(findCellAt(cells, 10 + BOX + 0.5, 12)?.id).toBe('a');
    expect(findCellAt(cells, 10 + CELL - 0.01, 10 + CELL - 0.01)?.id).toBe('a');
    expect(findCellAt(cells, 10 + CELL, 12)?.id).toBe('b');
  });

  it('finds nothing outside the cells', () => {
    expect(findCellAt(cells, 0, 0)).toBeUndefined();
    expect(findCellAt(cells, 12, 10 + CELL + 1)).toBeUndefined();
  });
});
