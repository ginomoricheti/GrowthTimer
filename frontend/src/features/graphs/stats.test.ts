import { describe, expect, it } from 'vitest';
import type { PomodoroRecordGet } from '@/shared/types';
import { dailySeries, percentOf, periodStats, weeklySeries, windowStart } from './stats';

const session = (id: number, date: string, minutes: number): PomodoroRecordGet => ({
  id,
  date,
  minutes,
  projectId: 1,
  project: 'Java',
});
const now = new Date(2026, 11, 9, 15, 0); // 9 Dec 2026, local

describe('dailySeries', () => {
  it('has one point per day, oldest first, ending today, with empty days at 0', () => {
    const series = dailySeries([session(1, '2026-12-09 08:00:00', 25)], now, 3);
    expect(series).toEqual([
      { date: '2026-12-07', minutes: 0 },
      { date: '2026-12-08', minutes: 0 },
      { date: '2026-12-09', minutes: 25 },
    ]);
  });

  it('adds the sessions of the same day and ignores those outside the window', () => {
    const series = dailySeries(
      [session(1, '2026-12-08 08:00:00', 25), session(2, '2026-12-08 21:30:00', 50), session(3, '2026-11-01 10:00:00', 99)],
      now,
      3
    );
    expect(series.map((p) => p.minutes)).toEqual([0, 75, 0]);
  });

  it('crosses a month boundary', () => {
    expect(dailySeries([], new Date(2026, 2, 2), 3).map((p) => p.date)).toEqual(['2026-02-28', '2026-03-01', '2026-03-02']);
  });
});

describe('windowStart', () => {
  it('is the first day of the window', () => {
    expect(windowStart(now, 30)).toBe('2026-11-10');
    expect(windowStart(now, 1)).toBe('2026-12-09');
  });
});

describe('periodStats', () => {
  it('totals the window only', () => {
    const stats = periodStats(
      [session(1, '2026-12-09 08:00:00', 60), session(2, '2026-12-09 10:00:00', 30), session(3, '2026-12-05 10:00:00', 30), session(4, '2026-10-01 10:00:00', 500)],
      now,
      30
    );
    expect(stats).toEqual({ minutes: 120, sessions: 3, activeDays: 2, minutesPerActiveDay: 60 });
  });

  it('is all zeros with no sessions', () => {
    expect(periodStats([], now)).toEqual({ minutes: 0, sessions: 0, activeDays: 0, minutesPerActiveDay: 0 });
  });
});

describe('percentOf', () => {
  it('rounds and tolerates an empty total', () => {
    expect(percentOf(1, 3)).toBe(33);
    expect(percentOf(5, 0)).toBe(0);
  });
});

describe('weeklySeries', () => {
  // 9 Dec 2026 is a Wednesday: its week starts Monday 7 Dec.
  it('groups minutes per project in Monday-to-Sunday weeks, oldest first', () => {
    const series = weeklySeries(
      [session(1, '2026-12-07 09:00:00', 30), session(2, '2026-12-09 09:00:00', 20), session(3, '2026-11-30 09:00:00', 60)],
      now,
      2
    );
    expect(series.labels).toEqual(['30/11', '7/12']);
    expect(series.projects).toEqual([{ id: 1, name: 'Java', minutes: [60, 50] }]);
  });

  it('ignores sessions before the first week', () => {
    const series = weeklySeries([session(1, '2026-10-01 09:00:00', 99)], now, 2);
    expect(series.projects).toEqual([]);
  });

  it('treats a Sunday as the end of its week', () => {
    const series = weeklySeries([session(1, '2026-12-06 09:00:00', 10)], now, 2);
    expect(series.projects[0].minutes).toEqual([10, 0]);
  });
});
