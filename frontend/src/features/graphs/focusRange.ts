import { toLocalDateStr } from '@/shared/utils/date';

export type FocusRangeKey = 'week' | 'month';

export const FOCUS_RANGES: { value: FocusRangeKey; label: string; days: number }[] = [
  { value: 'week', label: 'Last 7 days', days: 7 },
  { value: 'month', label: 'Last 30 days', days: 30 },
];

/** The last `days` days up to and including today, by the local calendar. */
export const focusRange = (key: FocusRangeKey, now: Date): { from: string; to: string } => {
  const days = FOCUS_RANGES.find((range) => range.value === key)?.days ?? 7;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
  return { from: toLocalDateStr(start), to: toLocalDateStr(now) };
};
