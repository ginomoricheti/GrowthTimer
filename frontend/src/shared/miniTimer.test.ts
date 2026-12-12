import { describe, expect, it } from 'vitest';
import { clockText, formatClock, phaseText, secondsLeft, type TimerState } from './miniTimer';

const state = (overrides: Partial<TimerState> = {}): TimerState => ({
  status: 'running',
  isBreak: false,
  wrapUp: false,
  overtime: false,
  endsAt: 100_000,
  remainingMs: 0,
  ...overrides,
});

describe('secondsLeft', () => {
  it('counts down from the end of the phase while running', () => {
    expect(secondsLeft(state(), 40_000)).toBe(60);
    expect(secondsLeft(state(), 40_001)).toBe(60);
    expect(secondsLeft(state(), 99_001)).toBe(1);
  });

  it('never goes below zero', () => {
    expect(secondsLeft(state(), 100_000)).toBe(0);
    expect(secondsLeft(state(), 250_000)).toBe(0);
  });

  it('stays frozen at what was left while paused, whatever the clock says', () => {
    const paused = state({ status: 'paused', remainingMs: 90_500 });
    expect(secondsLeft(paused, 0)).toBe(91);
    expect(secondsLeft(paused, 999_999)).toBe(91);
  });
});

describe('overtime', () => {
  const overtime = (overrides: Partial<TimerState> = {}) => state({ overtime: true, endsAt: 100_000, ...overrides });

  it('counts up from when it began while running', () => {
    expect(secondsLeft(overtime(), 100_000)).toBe(0);
    expect(secondsLeft(overtime(), 165_900)).toBe(65);
  });

  it('never reads a negative time if the clock is behind', () => {
    expect(secondsLeft(overtime(), 90_000)).toBe(0);
  });

  it('stays frozen at what had elapsed while paused', () => {
    const paused = overtime({ status: 'paused', remainingMs: 90_900 });
    expect(secondsLeft(paused, 0)).toBe(90);
    expect(secondsLeft(paused, 999_999)).toBe(90);
  });

  it('is written with a plus and called overtime', () => {
    expect(clockText(overtime(), 165_000)).toBe('+01:05');
    expect(phaseText(overtime())).toBe('Overtime');
    expect(phaseText(overtime({ status: 'paused' }))).toBe('Paused');
  });

  it('writes the other phases without a plus', () => {
    expect(clockText(state(), 40_000)).toBe('01:00');
  });
});

describe('formatClock', () => {
  it('pads minutes and seconds', () => expect(formatClock(5)).toBe('00:05'));
  it('lets minutes pass 59', () => expect(formatClock(3725)).toBe('62:05'));
});

describe('phaseText', () => {
  it('uses the same words as the main timer', () => {
    expect(phaseText(state({ status: 'idle' }))).toBe('Ready');
    expect(phaseText(state({ status: 'paused' }))).toBe('Paused');
    expect(phaseText(state({ isBreak: true }))).toBe('Break');
    expect(phaseText(state({ wrapUp: true }))).toBe('Wrap up');
    expect(phaseText(state())).toBe('Work');
  });
});
