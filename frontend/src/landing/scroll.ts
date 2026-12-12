export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/**
 * Progress through a tall track that holds a sticky stage: 0 while the track's top is at or below
 * the viewport's top, 1 once its bottom reaches the viewport's bottom.
 */
export const trackProgress = (top: number, height: number, viewport: number) => {
  const run = height - viewport;
  return run <= 0 ? 0 : clamp01(-top / run);
};

/**
 * Progress of an element crossing the screen: 0 while its top is at 90% of the viewport (just
 * entering), 1 once its middle has reached 40% of it.
 */
export const revealProgress = (top: number, height: number, viewport: number) =>
  clamp01((viewport * 0.9 - top) / (viewport * 0.5 + height / 2));

/** Which of `count` equal slices of the journey a progress value falls in. */
export const activeIndex = (progress: number, count: number) =>
  Math.min(count - 1, Math.floor(clamp01(progress) * count));

/** Moves `shown` a fraction of the way to `target`, landing exactly once it is close enough. */
export const easeToward = (shown: number, target: number, rate = 0.14, epsilon = 0.0004) => {
  const next = shown + (target - shown) * rate;
  return Math.abs(target - next) < epsilon ? target : next;
};
