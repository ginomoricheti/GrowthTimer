import { describe, expect, it } from 'vitest';
import { defaultChoice, quarterHasStarted, resolvePeriod, type PeriodChoice } from './period';

const now = new Date(2026, 11, 9, 15, 0); // Wednesday 9 December 2026 (Q4)
const choice = (preset: PeriodChoice['preset'], year = 2026, quarter: PeriodChoice['quarter'] = 4): PeriodChoice => ({ preset, year, quarter });

describe('resolvePeriod', () => {
  it('all time is open on both ends and has nothing to compare with', () => {
    expect(resolvePeriod(choice('all'), now)).toEqual({
      range: { from: null, to: null },
      label: 'All time',
      previous: null,
      previousLabel: null,
    });
  });

  it('the current month runs to today and is compared with the same days of the month before', () => {
    const p = resolvePeriod(choice('month'), now);
    expect(p.range).toEqual({ from: '2026-12-01', to: '2026-12-09' });
    expect(p.previous).toEqual({ from: '2026-11-01', to: '2026-11-09' });
    expect([p.label, p.previousLabel]).toEqual(['December 2026', 'November 2026']);
  });

  it('the current quarter runs to today and is compared with the same number of days of the one before', () => {
    const p = resolvePeriod(choice('quarter'), now);
    expect(p.range).toEqual({ from: '2026-10-01', to: '2026-12-09' });
    expect(p.previous).toEqual({ from: '2026-07-01', to: '2026-09-08' }); // 70 days each
    expect([p.label, p.previousLabel]).toEqual(['Q4 2026', 'Q3 2026']);
  });

  it('the current year runs to today and is compared with the same days of last year', () => {
    const p = resolvePeriod(choice('year'), now);
    expect(p.range).toEqual({ from: '2026-01-01', to: '2026-12-09' });
    expect(p.previous).toEqual({ from: '2025-01-01', to: '2025-12-09' });
    expect([p.label, p.previousLabel]).toEqual(['2026', '2025']);
  });

  it('a finished quarter is whole and is compared with the whole of the previous one', () => {
    const p = resolvePeriod(choice('pick', 2026, 2), now);
    expect(p.range).toEqual({ from: '2026-04-01', to: '2026-06-30' });
    expect(p.previous).toEqual({ from: '2026-01-01', to: '2026-03-31' });
    expect(p.label).toBe('Q2 2026');
  });

  it('the first quarter is compared with the last of the year before, in full', () => {
    const p = resolvePeriod(choice('pick', 2026, 1), now);
    expect(p.previous).toEqual({ from: '2025-10-01', to: '2025-12-31' });
    expect(p.previousLabel).toBe('Q4 2025');
  });

  it('picking the quarter in progress behaves like "this quarter"', () => {
    expect(resolvePeriod(choice('pick', 2026, 4), now)).toEqual(resolvePeriod(choice('quarter'), now));
  });

  it('on the first day of a month there is one day to compare', () => {
    const p = resolvePeriod(choice('month'), new Date(2027, 2, 1));
    expect(p.range).toEqual({ from: '2027-03-01', to: '2027-03-01' });
    expect(p.previous).toEqual({ from: '2027-02-01', to: '2027-02-01' });
  });

  it('a longer month is not stretched past the end of a shorter one', () => {
    const p = resolvePeriod(choice('month'), new Date(2027, 2, 31)); // 31 March vs February (28 days)
    expect(p.previous).toEqual({ from: '2027-02-01', to: '2027-02-28' });
  });

  it('January is compared with December of the year before', () => {
    const p = resolvePeriod(choice('month'), new Date(2027, 0, 15));
    expect(p.previous).toEqual({ from: '2026-12-01', to: '2026-12-15' });
    expect(p.previousLabel).toBe('December 2026');
  });
});

describe('quarterHasStarted', () => {
  it('does not offer the future', () => {
    expect(quarterHasStarted(2026, 4, now)).toBe(true);
    expect(quarterHasStarted(2027, 1, now)).toBe(false);
    expect(quarterHasStarted(2025, 4, now)).toBe(true);
  });
});

describe('defaultChoice', () => {
  it('starts on all time, pointing the picker at the current quarter', () => {
    expect(defaultChoice(now)).toEqual({ preset: 'all', year: 2026, quarter: 4 });
  });
});
