import { describe, expect, it } from 'vitest';
import { accuracyRows, describeRatio, MIN_ESTIMATE_SAMPLES, parseEstimate } from './estimates';

const item = (id: number, name: string, samples: number, estimatedMinutes: number, actualMinutes: number) => ({
  id, name, samples, estimatedMinutes, actualMinutes,
});

describe('accuracyRows', () => {
  it('leaves out what has fewer sessions than the minimum sample', () => {
    const rows = accuracyRows([
      item(1, 'Few', MIN_ESTIMATE_SAMPLES - 1, 100, 200),
      item(2, 'Enough', MIN_ESTIMATE_SAMPLES, 100, 140),
    ]);

    expect(rows.map((row) => row.name)).toEqual(['Enough']);
  });

  it('is the actual time over the estimated one', () => {
    const [row] = accuracyRows([item(1, 'Java', 6, 200, 280)]);

    expect(row.ratio).toBeCloseTo(1.4);
  });

  it('puts the best sampled first, then by name', () => {
    const rows = accuracyRows([item(1, 'B', 6, 60, 60), item(2, 'A', 6, 60, 60), item(3, 'C', 9, 60, 60)]);

    expect(rows.map((row) => row.name)).toEqual(['C', 'A', 'B']);
  });

  it('ignores a group whose estimates add up to nothing', () => {
    expect(accuracyRows([item(1, 'Odd', 6, 0, 30)])).toEqual([]);
  });
});

describe('describeRatio', () => {
  it.each([
    [1.4, 'takes 1.4× your estimate'],
    [0.7, 'takes 0.7× your estimate'],
    [1, 'on target'],
    [1.09, 'on target'],
    [0.91, 'on target'],
    [1.2, 'takes 1.2× your estimate'],
  ])('%s is described as "%s"', (ratio, text) => {
    expect(describeRatio(ratio)).toBe(text);
  });
});

describe('parseEstimate', () => {
  it.each([
    ['25', 25],
    ['1', 1],
    ['1440', 1440],
    ['', undefined],
    ['0', undefined],
    ['-5', undefined],
    ['2.5', undefined],
    ['1441', undefined],
    ['abc', undefined],
  ])('%j gives %s', (text, minutes) => {
    expect(parseEstimate(text)).toBe(minutes);
  });
});
