/**
 * The elastic timer: when the work phase ends the timer does not start the break but keeps
 * counting up ("overtime"), and the break that follows is proportional to the time worked.
 */

export type ElasticRules = {
  /** One minute of break for every `ratio` minutes worked. */
  ratio: number;
  /** The break is never shorter than this... */
  minBreakMs: number;
  /** ...nor longer than this. */
  maxBreakMs: number;
};

const MINUTE_MS = 60_000;

/** The break earned by `workedMs` of work in a row, in whole minutes between the limits. */
export const elasticBreakMs = (workedMs: number, { ratio, minBreakMs, maxBreakMs }: ElasticRules): number => {
  const proportional = Math.round(workedMs / ratio / MINUTE_MS) * MINUTE_MS;
  return Math.min(maxBreakMs, Math.max(minBreakMs, proportional));
};
