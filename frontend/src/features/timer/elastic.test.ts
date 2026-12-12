import { describe, expect, it } from 'vitest';
import { elasticBreakMs, type ElasticRules } from './elastic';

const MIN = 60_000;
const rules: ElasticRules = { ratio: 5, minBreakMs: 5 * MIN, maxBreakMs: 30 * MIN };

describe('elasticBreakMs', () => {
  it('is one minute of break for every `ratio` minutes worked', () => {
    expect(elasticBreakMs(100 * MIN, rules)).toBe(20 * MIN);
    expect(elasticBreakMs(60 * MIN, { ...rules, ratio: 4 })).toBe(15 * MIN);
  });

  it('rounds to whole minutes', () => {
    expect(elasticBreakMs(67 * MIN, rules)).toBe(13 * MIN); // 13.4
    expect(elasticBreakMs(68 * MIN, rules)).toBe(14 * MIN); // 13.6
  });

  it('is never shorter than the minimum', () => {
    expect(elasticBreakMs(10 * MIN, rules)).toBe(5 * MIN);
  });

  it('is never longer than the maximum', () => {
    expect(elasticBreakMs(500 * MIN, rules)).toBe(30 * MIN);
  });
});
