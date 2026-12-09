import { describe, expect, it } from 'vitest';
import type { ActivityRow } from '@/shared/types';
import {
  activityTotals,
  alignTo,
  bucketKindFor,
  bucketMinutes,
  bucketMinutesByProject,
  changePercent,
  makeBuckets,
  percentOf,
  periodBounds,
} from './activity';

const row = (date: string, idProject: number, minutes: number, sessions = 1): ActivityRow => ({ date, idProject, minutes, sessions });

describe('bucketKindFor', () => {
  it('uses days, weeks or months depending on how long the period is', () => {
    expect(bucketKindFor('2026-12-01', '2026-12-09')).toBe('day');
    expect(bucketKindFor('2026-12-01', '2026-12-31')).toBe('day');
    expect(bucketKindFor('2026-10-01', '2026-12-09')).toBe('week');
    expect(bucketKindFor('2026-01-01', '2026-12-09')).toBe('month');
  });
});

describe('makeBuckets', () => {
  it('has a bucket per day, empty ones included', () => {
    const b = makeBuckets('2026-12-30', '2027-01-02', 'day');
    expect(b.keys).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(b.labels).toEqual(['30/12', '31/12', '1/1', '2/1']);
  });

  it('starts each week on its Monday, even when the period starts mid-week', () => {
    const b = makeBuckets('2026-12-09', '2026-12-21', 'week'); // Wed 9 Dec .. Mon 21 Dec
    expect(b.keys).toEqual(['2026-12-07', '2026-12-14', '2026-12-21']);
  });

  it('has a bucket per month, labelled with the short year', () => {
    const b = makeBuckets('2026-11-15', '2027-01-03', 'month');
    expect(b.keys).toEqual(['2026-11-01', '2026-12-01', '2027-01-01']);
    expect(b.labels).toEqual(['Nov 26', 'Dec 26', 'Jan 27']);
  });
});

describe('bucketMinutes', () => {
  it('adds the minutes of each bucket and ignores days outside them', () => {
    const buckets = makeBuckets('2026-12-07', '2026-12-20', 'week');
    const minutes = bucketMinutes(
      [row('2026-12-07', 1, 30), row('2026-12-13', 2, 20), row('2026-12-14', 1, 10), row('2026-11-01', 1, 99)],
      buckets
    );
    expect(minutes).toEqual([50, 10]);
  });

  it('splits by project, the biggest first', () => {
    const buckets = makeBuckets('2026-12-01', '2026-12-03', 'day');
    const byProject = bucketMinutesByProject(
      [row('2026-12-01', 1, 10), row('2026-12-02', 2, 50), row('2026-12-03', 1, 10)],
      buckets
    );
    expect(byProject).toEqual([
      { id: 2, minutes: [0, 50, 0] },
      { id: 1, minutes: [10, 0, 10] },
    ]);
  });
});

describe('activityTotals', () => {
  it('counts minutes, sessions and the days that had work', () => {
    const totals = activityTotals([row('2026-12-01', 1, 60, 2), row('2026-12-01', 2, 30, 1), row('2026-12-03', 1, 30, 1)]);
    expect(totals).toEqual({ minutes: 120, sessions: 4, activeDays: 2, minutesPerActiveDay: 60 });
  });

  it('is all zeros with nothing', () => {
    expect(activityTotals([])).toEqual({ minutes: 0, sessions: 0, activeDays: 0, minutesPerActiveDay: 0 });
  });
});

describe('periodBounds', () => {
  const now = new Date(2026, 11, 9);

  it('uses the ends of a closed period', () => {
    expect(periodBounds({ from: '2026-10-01', to: '2026-12-09' }, [], now)).toEqual({ from: '2026-10-01', to: '2026-12-09' });
  });

  it('starts an open period at the first session and ends it today', () => {
    const rows = [row('2025-03-02', 1, 10), row('2024-11-20', 1, 10)];
    expect(periodBounds({ from: null, to: null }, rows, now)).toEqual({ from: '2024-11-20', to: '2026-12-09' });
  });

  it('falls back to today when there is nothing yet', () => {
    expect(periodBounds({ from: null, to: null }, [], now)).toEqual({ from: '2026-12-09', to: '2026-12-09' });
  });
});

describe('comparison helpers', () => {
  it('lines up the previous period under the current one, with gaps where it is shorter', () => {
    expect(alignTo(4, [1, 2])).toEqual([1, 2, null, null]);
    expect(alignTo(2, [1, 2, 3])).toEqual([1, 2]);
  });

  it('gives the change in whole percent, or null with nothing before', () => {
    expect(changePercent(150, 100)).toBe(50);
    expect(changePercent(50, 100)).toBe(-50);
    expect(changePercent(10, 0)).toBeNull();
  });

  it('gives the share in whole percent', () => {
    expect(percentOf(1, 3)).toBe(33);
    expect(percentOf(5, 0)).toBe(0);
  });
});
