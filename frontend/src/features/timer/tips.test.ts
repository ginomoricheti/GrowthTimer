import { describe, expect, it } from 'vitest';
import { BREAK_TIPS, nextTip } from './tips';

describe('BREAK_TIPS', () => {
  it('are short, distinct lines', () => {
    expect(new Set(BREAK_TIPS).size).toBe(BREAK_TIPS.length);
    expect(BREAK_TIPS.every((tip) => tip.length > 0 && tip.length <= 100)).toBe(true);
  });

  it('cover the 20-20-20 rule and getting away from screens', () => {
    expect(BREAK_TIPS.some((tip) => tip.includes('20-20-20'))).toBe(true);
    expect(BREAK_TIPS.some((tip) => /screen/i.test(tip))).toBe(true);
  });
});

describe('nextTip', () => {
  it('never repeats the previous one, whatever the dice say', () => {
    for (const previous of BREAK_TIPS) {
      for (const roll of [0, 0.25, 0.5, 0.75, 0.999999, 1]) {
        expect(nextTip(previous, () => roll)).not.toBe(previous);
      }
    }
  });

  it('can reach every other tip', () => {
    const reached = new Set<string>();
    for (let i = 0; i < BREAK_TIPS.length - 1; i++) {
      reached.add(nextTip(BREAK_TIPS[0], () => i / (BREAK_TIPS.length - 1)));
    }

    expect(reached.size).toBe(BREAK_TIPS.length - 1);
    expect(reached.has(BREAK_TIPS[0])).toBe(false);
  });

  it('gives any tip when there is no previous one', () => {
    expect(BREAK_TIPS).toContain(nextTip(null));
    expect(nextTip(null, () => 0)).toBe(BREAK_TIPS[0]);
  });
});
