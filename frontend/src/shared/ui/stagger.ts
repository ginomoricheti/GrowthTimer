import type { CSSProperties } from 'react';

/** Items past this one share its delay, so a long list does not take seconds to appear. */
const MAX_STAGGER_STEPS = 12;

/** Use with the `stagger-item` class (index.css): each item enters a little after the previous. */
export const staggerStyle = (index: number): CSSProperties =>
  ({ '--i': Math.min(Math.max(index, 0), MAX_STAGGER_STEPS) }) as CSSProperties;
