/** Estimated against actual minutes of the sessions that had an estimate. */
export interface EstimateAccuracyItem {
  id: number;
  name: string;
  /** Sessions that had an estimate. */
  samples: number;
  estimatedMinutes: number;
  actualMinutes: number;
}

export interface EstimateAccuracy {
  byProject: EstimateAccuracyItem[];
  byCategory: EstimateAccuracyItem[];
}

/** Longest estimate the backend accepts: a session cannot be longer than a day. */
export const MAX_ESTIMATE_MINUTES = 24 * 60;
