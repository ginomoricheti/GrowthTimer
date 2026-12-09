/** Pure maths behind dragging a list: fling momentum and elastic edges. */

/** A fling loses 63% of its speed every this many ms. */
const MOMENTUM_TIME_CONSTANT_MS = 325;

/** Below this speed (px/ms) a fling is over. */
export const MIN_FLING_SPEED = 0.02;

/** The fastest a fling may start (px/ms): a hard flick carries the list a few cards, not to the end. */
export const MAX_FLING_SPEED = 2.5;

/** Past the edge the list gives way, but never further than this (px). */
export const MAX_ELASTIC_PULL = 120;

/** How much of the pointer's movement past the edge the list follows at first. */
const ELASTIC_STIFFNESS = 0.55;

/** The speed a fling starts with, given how fast the pointer was moving when released. */
export const flingSpeed = (speed: number): number => Math.sign(speed) * Math.min(Math.abs(speed), MAX_FLING_SPEED);

/** Speed (px/ms) of a fling `elapsedMs` after it was released at `speed`. */
export const decayedSpeed = (speed: number, elapsedMs: number): number =>
  speed * Math.exp(-elapsedMs / MOMENTUM_TIME_CONSTANT_MS);

/**
 * How far to show the list pulled when the pointer is `distance` px past the
 * edge: it follows at first and resists more and more, approaching but never
 * reaching MAX_ELASTIC_PULL. Keeps the sign of `distance`.
 */
export const elasticPull = (distance: number): number => {
  const resistance = 1 + (Math.abs(distance) * ELASTIC_STIFFNESS) / MAX_ELASTIC_PULL;
  return Math.sign(distance) * MAX_ELASTIC_PULL * (1 - 1 / resistance);
};

/** Blends a new sample into the running speed estimate, so one jittery event does not decide a fling. */
export const smoothedSpeed = (previous: number, deltaPx: number, deltaMs: number): number => {
  if (deltaMs <= 0) return previous;
  const sample = deltaPx / deltaMs;
  return previous * 0.6 + sample * 0.4;
};
