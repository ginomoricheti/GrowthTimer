import type { PomodoroRecordGet } from '@/shared/types';
import { safeParseDate, toLocalDateStr } from '@/shared/utils/date';

export interface DayPoint {
  /** Local calendar day, 'YYYY-MM-DD'. */
  date: string;
  minutes: number;
}

export const TREND_DAYS = 30;

const addDays = (day: Date, delta: number): Date => {
  const next = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  next.setDate(next.getDate() + delta);
  return next;
};

/** First day of the window that ends today and spans `days` days, as 'YYYY-MM-DD'. */
export const windowStart = (now: Date, days: number = TREND_DAYS): string => toLocalDateStr(addDays(now, -(days - 1)));

/** Minutes per local day for the last `days` days ending today, empty days included. */
export const dailySeries = (sessions: PomodoroRecordGet[], now: Date, days: number = TREND_DAYS): DayPoint[] => {
  const minutesByDay = new Map<string, number>();
  for (const session of sessions) {
    const day = toLocalDateStr(safeParseDate(session.date));
    minutesByDay.set(day, (minutesByDay.get(day) ?? 0) + session.minutes);
  }
  return Array.from({ length: days }, (_, i) => {
    const date = toLocalDateStr(addDays(now, i - (days - 1)));
    return { date, minutes: minutesByDay.get(date) ?? 0 };
  });
};

export interface PeriodStats {
  minutes: number;
  sessions: number;
  activeDays: number;
  /** Average minutes on the days that had any work; 0 with none. */
  minutesPerActiveDay: number;
}

/** Totals over the last `days` days ending today. */
export const periodStats = (sessions: PomodoroRecordGet[], now: Date, days: number = TREND_DAYS): PeriodStats => {
  const start = windowStart(now, days);
  const end = toLocalDateStr(now);
  const inWindow = sessions.filter((session) => {
    const day = toLocalDateStr(safeParseDate(session.date));
    return day >= start && day <= end;
  });
  const minutes = inWindow.reduce((sum, session) => sum + session.minutes, 0);
  const activeDays = new Set(inWindow.map((session) => toLocalDateStr(safeParseDate(session.date)))).size;
  return {
    minutes,
    sessions: inWindow.length,
    activeDays,
    minutesPerActiveDay: activeDays === 0 ? 0 : Math.round(minutes / activeDays),
  };
};

/** Share of `value` in `total` as a whole percent; 0 when there is nothing. */
export const percentOf = (value: number, total: number): number => (total <= 0 ? 0 : Math.round((value / total) * 100));
