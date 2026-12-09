import { toLocalDateStr } from '@/shared/utils/date';

export type PeriodPreset = 'all' | 'year' | 'quarter' | 'month' | 'pick';
export type Quarter = 1 | 2 | 3 | 4;

/** What the user chose; `year` and `quarter` only matter for `pick`. */
export interface PeriodChoice {
  preset: PeriodPreset;
  year: number;
  quarter: Quarter;
}

/** First and last day (both included), 'YYYY-MM-DD'; null is open. */
export interface DateRange {
  from: string | null;
  to: string | null;
}

export interface ResolvedPeriod {
  range: DateRange;
  label: string;
  /** The period to compare with; null when there is none (all time). */
  previous: DateRange | null;
  previousLabel: string | null;
}

interface Bounds {
  start: Date;
  end: Date;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const day = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const addDays = (date: Date, delta: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
const diffDays = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86_400_000);
const earliest = (a: Date, b: Date) => (a.getTime() <= b.getTime() ? a : b);

const yearBounds = (year: number): Bounds => ({ start: new Date(year, 0, 1), end: new Date(year, 11, 31) });
const quarterBounds = (year: number, quarter: Quarter): Bounds => ({
  start: new Date(year, (quarter - 1) * 3, 1),
  end: new Date(year, quarter * 3, 0),
});
const monthBounds = (year: number, month: number): Bounds => ({
  start: new Date(year, month, 1),
  end: new Date(year, month + 1, 0),
});

export const quarterOf = (date: Date): Quarter => (Math.floor(date.getMonth() / 3) + 1) as Quarter;

const previousQuarter = (year: number, quarter: Quarter): { year: number; quarter: Quarter } =>
  quarter === 1 ? { year: year - 1, quarter: 4 } : { year, quarter: (quarter - 1) as Quarter };

export const quarterLabel = (year: number, quarter: Quarter) => `Q${quarter} ${year}`;
const monthLabel = (year: number, month: number) => `${MONTHS[month]} ${year}`;

const toRange = (start: Date, end: Date): DateRange => ({ from: toLocalDateStr(start), to: toLocalDateStr(end) });

/**
 * The days of `current` that have happened, and the equivalent days of
 * `previous`: the same number of days from its start while `current` is still
 * running (so a month in progress is not set against a whole month), the whole
 * of it once `current` is over.
 */
const compare = (current: Bounds, previous: Bounds, today: Date): { range: DateRange; previous: DateRange } => {
  const upTo = earliest(current.end, today);
  const complete = current.end.getTime() <= today.getTime();
  const previousEnd = complete ? previous.end : earliest(previous.end, addDays(previous.start, diffDays(current.start, upTo)));
  return { range: toRange(current.start, upTo), previous: toRange(previous.start, previousEnd) };
};

/** Turns the user's choice into the days to ask for, and the days to compare with. */
export const resolvePeriod = (choice: PeriodChoice, now: Date): ResolvedPeriod => {
  const today = day(now);
  const year = today.getFullYear();

  switch (choice.preset) {
    case 'all':
      return { range: { from: null, to: null }, label: 'All time', previous: null, previousLabel: null };

    case 'year': {
      const { range, previous } = compare(yearBounds(year), yearBounds(year - 1), today);
      return { range, label: String(year), previous, previousLabel: String(year - 1) };
    }

    case 'month': {
      const month = today.getMonth();
      const before = new Date(year, month - 1, 1);
      const { range, previous } = compare(monthBounds(year, month), monthBounds(before.getFullYear(), before.getMonth()), today);
      return { range, label: monthLabel(year, month), previous, previousLabel: monthLabel(before.getFullYear(), before.getMonth()) };
    }

    case 'quarter':
    case 'pick': {
      const current = choice.preset === 'quarter' ? { year, quarter: quarterOf(today) } : { year: choice.year, quarter: choice.quarter };
      const before = previousQuarter(current.year, current.quarter);
      const { range, previous } = compare(
        quarterBounds(current.year, current.quarter),
        quarterBounds(before.year, before.quarter),
        today
      );
      return {
        range,
        label: quarterLabel(current.year, current.quarter),
        previous,
        previousLabel: quarterLabel(before.year, before.quarter),
      };
    }
  }
};

/** Whether a quarter has started: the picker does not offer the future. */
export const quarterHasStarted = (year: number, quarter: Quarter, now: Date): boolean =>
  quarterBounds(year, quarter).start.getTime() <= day(now).getTime();

export const defaultChoice = (now: Date): PeriodChoice => ({ preset: 'all', year: now.getFullYear(), quarter: quarterOf(now) });
