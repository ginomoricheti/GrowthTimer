import { describe, expect, it } from 'vitest';
import { decayedSpeed, elasticPull, flingSpeed, MAX_ELASTIC_PULL, MAX_FLING_SPEED, MIN_FLING_SPEED, smoothedSpeed } from './scrollPhysics';

describe('decayedSpeed', () => {
  it('starts at the release speed', () => {
    expect(decayedSpeed(2, 0)).toBe(2);
  });

  it('keeps losing speed, in either direction, without ever reversing', () => {
    expect(decayedSpeed(2, 300)).toBeLessThan(2);
    expect(decayedSpeed(2, 300)).toBeGreaterThan(decayedSpeed(2, 600));
    expect(decayedSpeed(-2, 300)).toBeCloseTo(-decayedSpeed(2, 300));
  });

  it('comes to rest in about a second and a half', () => {
    expect(Math.abs(decayedSpeed(2, 1500))).toBeLessThan(MIN_FLING_SPEED * 1.2);
  });
});

describe('flingSpeed', () => {
  it('leaves a gentle flick as it was', () => {
    expect(flingSpeed(1.2)).toBe(1.2);
    expect(flingSpeed(-1.2)).toBe(-1.2);
  });

  it('caps a hard flick, in either direction', () => {
    expect(flingSpeed(9)).toBe(MAX_FLING_SPEED);
    expect(flingSpeed(-9)).toBe(-MAX_FLING_SPEED);
  });
});

describe('elasticPull', () => {
  it('does not move without a pull', () => {
    expect(elasticPull(0)).toBe(0);
  });

  it('follows the pointer at first, but less than 1:1', () => {
    expect(elasticPull(10)).toBeGreaterThan(0);
    expect(elasticPull(10)).toBeLessThan(10);
  });

  it('resists more and more and never passes the limit', () => {
    const near = elasticPull(100) - elasticPull(50);
    const far = elasticPull(1000) - elasticPull(950);
    expect(far).toBeLessThan(near);
    expect(elasticPull(100_000)).toBeLessThan(MAX_ELASTIC_PULL);
  });

  it('keeps the direction of the pull', () => {
    expect(elasticPull(-40)).toBeCloseTo(-elasticPull(40));
  });
});

describe('smoothedSpeed', () => {
  it('moves towards the latest sample without jumping to it', () => {
    const next = smoothedSpeed(0, 100, 10); // 10 px/ms sample
    expect(next).toBeGreaterThan(0);
    expect(next).toBeLessThan(10);
  });

  it('ignores a sample with no elapsed time', () => {
    expect(smoothedSpeed(1.5, 50, 0)).toBe(1.5);
  });
});
