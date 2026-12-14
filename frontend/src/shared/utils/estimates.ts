import { MAX_ESTIMATE_MINUTES, type EstimateAccuracyItem } from '@/shared/types';

/** The most pomodoros of this length that still fit in an estimate the backend accepts. */
export const maxEstimatePomodoros = (pomodoroMinutes: number): number =>
  Math.floor(MAX_ESTIMATE_MINUTES / pomodoroMinutes);

/** An estimate in pomodoros as the minutes the backend stores, or undefined when there is none. */
export const estimateMinutes = (pomodoros: number, pomodoroMinutes: number): number | undefined =>
  Number.isInteger(pomodoros) && pomodoros >= 1 && pomodoros <= maxEstimatePomodoros(pomodoroMinutes)
    ? pomodoros * pomodoroMinutes
    : undefined;

/** Fewer estimated sessions than this say nothing about how someone plans. */
export const MIN_ESTIMATE_SAMPLES = 5;

/** Within this share of the estimate counts as on target. */
const ON_TARGET_TOLERANCE = 0.1;

export interface AccuracyRow extends EstimateAccuracyItem {
  /** Actual over estimated minutes: 1.4 means the work took 40% longer than planned. */
  ratio: number;
}

/** The items with enough sessions to be meaningful, the best sampled first. */
export const accuracyRows = (items: EstimateAccuracyItem[]): AccuracyRow[] =>
  items
    .filter((item) => item.samples >= MIN_ESTIMATE_SAMPLES && item.estimatedMinutes > 0)
    .map((item) => ({ ...item, ratio: item.actualMinutes / item.estimatedMinutes }))
    .sort((a, b) => b.samples - a.samples || a.name.localeCompare(b.name));

/** "takes 1.4× your estimate", "on target", "takes 0.7× your estimate". */
export const describeRatio = (ratio: number): string =>
  Math.abs(ratio - 1) <= ON_TARGET_TOLERANCE
    ? 'on target'
    : `takes ${ratio.toFixed(1)}× your estimate`;
