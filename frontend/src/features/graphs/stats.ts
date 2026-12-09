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

export const WEEKS = 8;

export interface WeeklySeries {
  /** First day (Monday) of each week, oldest first, as 'd/M'. */
  labels: string[];
  /** Minutes per week for each project that had work in the period. */
  projects: { id: number; name: string; minutes: number[] }[];
}

/** Monday of the week that contains `day`. */
const mondayOf = (day: Date): Date => addDays(day, -((day.getDay() + 6) % 7));

/** Minutes per project for each of the last `weeks` weeks (Monday to Sunday), this week included. */
export const weeklySeries = (sessions: PomodoroRecordGet[], now: Date, weeks: number = WEEKS): WeeklySeries => {
  const firstMonday = addDays(mondayOf(now), -7 * (weeks - 1));
  const starts = Array.from({ length: weeks }, (_, i) => addDays(firstMonday, 7 * i));
  const startKeys = starts.map(toLocalDateStr);
  const byProject = new Map<number, { id: number; name: string; minutes: number[] }>();

  for (const session of sessions) {
    const day = toLocalDateStr(safeParseDate(session.date));
    // The week is the last start that is not after the day.
    let week = -1;
    for (let i = 0; i < weeks; i += 1) if (startKeys[i] <= day) week = i;
    if (week < 0 || day > toLocalDateStr(now)) continue;
    const entry = byProject.get(session.projectId) ?? {
      id: session.projectId,
      name: session.project,
      minutes: new Array<number>(weeks).fill(0),
    };
    entry.minutes[week] += session.minutes;
    byProject.set(session.projectId, entry);
  }

  return {
    labels: starts.map((start) => `${start.getDate()}/${start.getMonth() + 1}`),
    projects: [...byProject.values()].sort((a, b) => b.minutes.reduce((x, y) => x + y, 0) - a.minutes.reduce((x, y) => x + y, 0)),
  };
};
