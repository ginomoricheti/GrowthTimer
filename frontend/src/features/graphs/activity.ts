import type { ActivityRow } from '@/shared/types';
import { toLocalDateStr } from '@/shared/utils/date';
import type { DateRange } from './period';

export type BucketKind = 'day' | 'week' | 'month';

export interface Buckets {
  kind: BucketKind;
  /** 'YYYY-MM-DD' of the first day of each bucket ('YYYY-MM-01' for months), oldest first. */
  keys: string[];
  labels: string[];
}

export interface ActivityTotals {
  minutes: number;
  sessions: number;
  activeDays: number;
  /** Average minutes on the days that had any work; 0 with none. */
  minutesPerActiveDay: number;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const parse = (date: string): Date => {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day);
};
const addDays = (date: Date, delta: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
const mondayOf = (date: Date) => addDays(date, -((date.getDay() + 6) % 7));
const spanDays = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1;

/** The days a period covers: its own ends, or for an open one the first session and today. */
export const periodBounds = (range: DateRange, rows: ActivityRow[], now: Date): { from: string; to: string } => {
  const today = toLocalDateStr(now);
  const first = rows.reduce<string | null>((min, row) => (min === null || row.date < min ? row.date : min), null);
  return { from: range.from ?? first ?? today, to: range.to ?? today };
};

/** Days for a month or less, weeks up to about four months, months beyond that. */
export const bucketKindFor = (from: string, to: string): BucketKind => {
  const days = spanDays(parse(from), parse(to));
  if (days <= 31) return 'day';
  if (days <= 125) return 'week';
  return 'month';
};

const keyOf = (date: Date, kind: BucketKind): string => {
  if (kind === 'day') return toLocalDateStr(date);
  if (kind === 'week') return toLocalDateStr(mondayOf(date));
  return toLocalDateStr(new Date(date.getFullYear(), date.getMonth(), 1));
};

const labelOf = (date: Date, kind: BucketKind): string =>
  kind === 'month' ? `${MONTHS[date.getMonth()]} ${String(date.getFullYear()).slice(2)}` : `${date.getDate()}/${date.getMonth() + 1}`;

/** Every bucket of the period, empty ones included, so a quiet stretch shows as a gap. */
export const makeBuckets = (from: string, to: string, kind: BucketKind): Buckets => {
  const end = parse(to);
  const keys: string[] = [];
  let cursor = parse(keyOf(parse(from), kind));
  while (cursor.getTime() <= end.getTime()) {
    keys.push(toLocalDateStr(cursor));
    cursor =
      kind === 'day'
        ? addDays(cursor, 1)
        : kind === 'week'
          ? addDays(cursor, 7)
          : new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }
  return { kind, keys, labels: keys.map((key) => labelOf(parse(key), kind)) };
};

/** Minutes in each bucket. */
export const bucketMinutes = (rows: ActivityRow[], buckets: Buckets): number[] => {
  const index = new Map(buckets.keys.map((key, i) => [key, i]));
  const minutes = buckets.keys.map(() => 0);
  for (const row of rows) {
    const i = index.get(keyOf(parse(row.date), buckets.kind));
    if (i !== undefined) minutes[i] += row.minutes;
  }
  return minutes;
};

/** Minutes in each bucket for each project, the biggest project first. */
export const bucketMinutesByProject = (
  rows: ActivityRow[],
  buckets: Buckets
): { id: number; minutes: number[] }[] => {
  const index = new Map(buckets.keys.map((key, i) => [key, i]));
  const byProject = new Map<number, number[]>();
  for (const row of rows) {
    const i = index.get(keyOf(parse(row.date), buckets.kind));
    if (i === undefined) continue;
    const minutes = byProject.get(row.idProject) ?? buckets.keys.map(() => 0);
    minutes[i] += row.minutes;
    byProject.set(row.idProject, minutes);
  }
  const size = (minutes: number[]) => minutes.reduce((sum, value) => sum + value, 0);
  return [...byProject.entries()].map(([id, minutes]) => ({ id, minutes })).sort((a, b) => size(b.minutes) - size(a.minutes));
};

export const activityTotals = (rows: ActivityRow[]): ActivityTotals => {
  const minutes = rows.reduce((sum, row) => sum + row.minutes, 0);
  const sessions = rows.reduce((sum, row) => sum + row.sessions, 0);
  const activeDays = new Set(rows.map((row) => row.date)).size;
  return { minutes, sessions, activeDays, minutesPerActiveDay: activeDays === 0 ? 0 : Math.round(minutes / activeDays) };
};

/**
 * Lines the previous period up under the current one, bucket by bucket. Where
 * the previous period is shorter there is no value (null), not a zero.
 */
export const alignTo = (length: number, series: number[]): (number | null)[] =>
  Array.from({ length }, (_, i) => (i < series.length ? series[i] : null));

/** Whole-percent change from `before` to `now`; null when there was nothing before. */
export const changePercent = (now: number, before: number): number | null =>
  before === 0 ? null : Math.round(((now - before) / before) * 100);

/** Share of `value` in `total` as a whole percent; 0 when there is nothing. */
export const percentOf = (value: number, total: number): number => (total <= 0 ? 0 : Math.round((value / total) * 100));
