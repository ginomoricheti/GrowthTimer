import { describe, expect, it } from 'vitest';
import {
  addIntelligence,
  distribute,
  removeIntelligence,
  replaceIntelligence,
  sameWeights,
  setWeight,
} from './weights';

const w = (idIntelligence: number, weight: number) => ({ idIntelligence, weight });
const total = (items: { weight: number }[]) => items.reduce((sum, item) => sum + item.weight, 0);

describe('distribute', () => {
  it('always adds up to the total, every part at least 1', () => {
    for (const bases of [[1, 1, 1], [60, 20, 20], [5, 0, 0], [0, 0], [99, 1]]) {
      const parts = distribute(100, bases);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(100);
      expect(Math.min(...parts)).toBeGreaterThanOrEqual(1);
    }
  });

  it('is proportional to the bases', () => {
    expect(distribute(100, [60, 20, 20])).toEqual([60, 20, 20]);
    expect(distribute(10, [1, 1])).toEqual([5, 5]);
  });
});

describe('setWeight', () => {
  it('rebalances the others in proportion, keeping 100', () => {
    const next = setWeight([w(1, 60), w(2, 20), w(3, 20)], 0, 80);
    expect(next.map((i) => i.weight)).toEqual([80, 10, 10]);
  });

  it('never leaves another intelligence below 1', () => {
    const next = setWeight([w(1, 50), w(2, 30), w(3, 20)], 0, 100);
    expect(next.map((i) => i.weight)).toEqual([98, 1, 1]);
  });

  it('keeps a lone intelligence at 100', () => {
    expect(setWeight([w(1, 40)], 0, 10)).toEqual([w(1, 100)]);
  });

  it('does not mutate its input', () => {
    const input = [w(1, 50), w(2, 50)];
    setWeight(input, 0, 90);
    expect(input).toEqual([w(1, 50), w(2, 50)]);
  });
});

describe('addIntelligence / removeIntelligence', () => {
  it('adds one taking its share from the others', () => {
    const next = addIntelligence([w(1, 70), w(2, 30)], 3);
    expect(total(next)).toBe(100);
    expect(next).toHaveLength(3);
    expect(next[2]).toEqual(w(3, 33));
  });

  it('refuses a fourth one or a duplicate', () => {
    const three = [w(1, 50), w(2, 30), w(3, 20)];
    expect(addIntelligence(three, 4)).toBe(three);
    const two = [w(1, 50), w(2, 50)];
    expect(addIntelligence(two, 2)).toBe(two);
  });

  it('gives the removed share back to the rest', () => {
    const next = removeIntelligence([w(1, 50), w(2, 30), w(3, 20)], 3);
    expect(next.map((i) => i.idIntelligence)).toEqual([1, 2]);
    expect(total(next)).toBe(100);
  });

  it('keeps the last intelligence', () => {
    const one = [w(1, 100)];
    expect(removeIntelligence(one, 1)).toBe(one);
  });
});

describe('replaceIntelligence / sameWeights', () => {
  it('swaps the intelligence of a row, keeping its weight', () => {
    expect(replaceIntelligence([w(1, 60), w(2, 40)], 0, 5)).toEqual([w(5, 60), w(2, 40)]);
  });

  it('refuses one already used by another row', () => {
    const items = [w(1, 60), w(2, 40)];
    expect(replaceIntelligence(items, 0, 2)).toBe(items);
  });

  it('compares regardless of order', () => {
    expect(sameWeights([w(1, 60), w(2, 40)], [w(2, 40), w(1, 60)])).toBe(true);
    expect(sameWeights([w(1, 60), w(2, 40)], [w(1, 50), w(2, 50)])).toBe(false);
  });
});
