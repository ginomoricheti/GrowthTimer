import { MAX_ESTIMATE_MINUTES, type EstimateAccuracyItem } from '@/shared/types';

/** The minutes typed as a whole number the backend accepts, or undefined when blank or invalid. */
export const parseEstimate = (value: string): number | undefined => {
  const minutes = Number(value);
  return Number.isInteger(minutes) && minutes >= 1 && minutes <= MAX_ESTIMATE_MINUTES ? minutes : undefined;
};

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
