import { describe, expect, it } from 'vitest';
import { staggerStyle } from './stagger';

describe('staggerStyle', () => {
  it('delays each item by its position', () => {
    expect(staggerStyle(0)).toEqual({ '--i': 0 });
    expect(staggerStyle(3)).toEqual({ '--i': 3 });
  });

  it('caps the delay so a long list does not take seconds to appear', () => {
    expect(staggerStyle(200)).toEqual({ '--i': 12 });
  });

  it('never goes negative', () => {
    expect(staggerStyle(-4)).toEqual({ '--i': 0 });
  });
});
