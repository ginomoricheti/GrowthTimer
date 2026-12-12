import { describe, expect, it } from 'vitest';
import { activeIndex, easeToward, revealProgress, trackProgress } from './scroll';
import { detectOs } from './platform';

describe('trackProgress', () => {
  it('is 0 before the stage pins and 1 when the track ends', () => {
    expect(trackProgress(300, 3000, 1000)).toBe(0);
    expect(trackProgress(0, 3000, 1000)).toBe(0);
    expect(trackProgress(-1000, 3000, 1000)).toBe(0.5);
    expect(trackProgress(-2000, 3000, 1000)).toBe(1);
    expect(trackProgress(-2600, 3000, 1000)).toBe(1);
  });

  it('does not divide by zero for a track that is not taller than the viewport', () => {
    expect(trackProgress(-50, 800, 1000)).toBe(0);
  });
});

describe('revealProgress', () => {
  it('goes from 0 (just entering) to 1 (middle at 40% of the viewport)', () => {
    expect(revealProgress(900, 200, 1000)).toBe(0);
    expect(revealProgress(300, 200, 1000)).toBe(1);
    expect(revealProgress(600, 200, 1000)).toBeGreaterThan(0);
    expect(revealProgress(600, 200, 1000)).toBeLessThan(1);
  });
});

describe('activeIndex', () => {
  it('splits the journey in equal slices and stays in range', () => {
    expect(activeIndex(0, 5)).toBe(0);
    expect(activeIndex(0.39, 5)).toBe(1);
    expect(activeIndex(0.4, 5)).toBe(2);
    expect(activeIndex(1, 5)).toBe(4);
    expect(activeIndex(2, 5)).toBe(4);
    expect(activeIndex(-1, 5)).toBe(0);
  });
});

describe('easeToward', () => {
  it('approaches the target and lands on it exactly', () => {
    let shown = 0;
    for (let i = 0; i < 200; i++) shown = easeToward(shown, 1);
    expect(shown).toBe(1);
    expect(easeToward(0, 1)).toBeCloseTo(0.14);
  });
});

describe('detectOs', () => {
  it('recognises the desktop systems and treats phones as other', () => {
    expect(detectOs('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120')).toBe('windows');
    expect(detectOs('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605')).toBe('macos');
    expect(detectOs('Mozilla/5.0 (X11; Linux x86_64) Firefox/121')).toBe('linux');
    expect(detectOs('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/120 Mobile')).toBe('other');
    expect(detectOs('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe('other');
  });
});
