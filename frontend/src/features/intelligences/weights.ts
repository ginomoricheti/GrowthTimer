import type { IntelligenceWeight } from '@/shared/types';

/** Mirrors the backend rule: a project works at most this many intelligences. */
export const MAX_INTELLIGENCES = 3;
export const TOTAL_WEIGHT = 100;

/**
 * Splits `total` into integers >= 1, proportional to `bases` (largest remainder
 * method, so the parts always add up to exactly `total`).
 */
export const distribute = (total: number, bases: number[]): number[] => {
  const n = bases.length;
  if (n === 0) return [];
  const sum = bases.reduce((a, b) => a + b, 0);
  const shares = bases.map((base) => (sum > 0 ? (total * base) / sum : total / n));
  const parts = shares.map((share) => Math.floor(share));
  let left = total - parts.reduce((a, b) => a + b, 0);
  const byRemainder = shares
    .map((share, index) => ({ index, remainder: share - Math.floor(share) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const { index } of byRemainder) {
    if (left <= 0) break;
    parts[index] += 1;
    left -= 1;
  }
  // Nobody may drop to 0: lift them to 1, paying from whoever has the most.
  for (let i = 0; i < n; i += 1) {
    while (parts[i] < 1) {
      const richest = parts.indexOf(Math.max(...parts));
      parts[richest] -= 1;
      parts[i] += 1;
    }
  }
  return parts;
};

const withWeights = (items: IntelligenceWeight[], weights: number[]): IntelligenceWeight[] =>
  items.map((item, index) => ({ ...item, weight: weights[index] }));

/** Sets one weight and rebalances the others so the total stays 100. */
export const setWeight = (items: IntelligenceWeight[], index: number, value: number): IntelligenceWeight[] => {
  if (items.length <= 1) return withWeights(items, items.map(() => TOTAL_WEIGHT));
  const max = TOTAL_WEIGHT - (items.length - 1);
  const next = Math.min(max, Math.max(1, Math.round(value)));
  const othersIndexes = items.map((_, i) => i).filter((i) => i !== index);
  const others = distribute(
    TOTAL_WEIGHT - next,
    othersIndexes.map((i) => items[i].weight)
  );
  const weights = items.map((item) => item.weight);
  weights[index] = next;
  othersIndexes.forEach((i, position) => (weights[i] = others[position]));
  return withWeights(items, weights);
};

/** Adds an intelligence with an even-ish share, taken from the others. No-op past the limit. */
export const addIntelligence = (items: IntelligenceWeight[], idIntelligence: number): IntelligenceWeight[] => {
  if (items.length >= MAX_INTELLIGENCES || items.some((item) => item.idIntelligence === idIntelligence)) {
    return items;
  }
  const share = Math.floor(TOTAL_WEIGHT / (items.length + 1));
  const rest = distribute(
    TOTAL_WEIGHT - share,
    items.map((item) => item.weight)
  );
  return [...withWeights(items, rest), { idIntelligence, weight: share }];
};

/** Removes one, giving its share to the rest. The last one cannot be removed. */
export const removeIntelligence = (items: IntelligenceWeight[], idIntelligence: number): IntelligenceWeight[] => {
  if (items.length <= 1) return items;
  const remaining = items.filter((item) => item.idIntelligence !== idIntelligence);
  if (remaining.length === items.length) return items;
  return withWeights(
    remaining,
    distribute(
      TOTAL_WEIGHT,
      remaining.map((item) => item.weight)
    )
  );
};

/** Swaps which intelligence a row refers to, keeping its weight. */
export const replaceIntelligence = (
  items: IntelligenceWeight[],
  index: number,
  idIntelligence: number
): IntelligenceWeight[] => {
  if (items.some((item, i) => i !== index && item.idIntelligence === idIntelligence)) return items;
  return items.map((item, i) => (i === index ? { ...item, idIntelligence } : item));
};

/** Same intelligences with the same weights, in any order. */
export const sameWeights = (a: IntelligenceWeight[], b: IntelligenceWeight[]): boolean =>
  a.length === b.length &&
  a.every((item) => b.some((other) => other.idIntelligence === item.idIntelligence && other.weight === item.weight));

/** The weights a new project of this category starts with; empty if unknown. */
export const defaultsFor = (
  categoryDefaults: { idCategory: number; weights: IntelligenceWeight[] }[],
  categoryId: number
): IntelligenceWeight[] => categoryDefaults.find((item) => item.idCategory === categoryId)?.weights ?? [];
