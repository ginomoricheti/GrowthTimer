import { describe, expect, it } from 'vitest';
import { focusRange } from './focusRange';

describe('focusRange', () => {
  it('is the last 7 days up to and including today', () => {
    expect(focusRange('week', new Date(2026, 11, 12, 15, 30))).toEqual({ from: '2026-12-06', to: '2026-12-12' });
  });

  it('is the last 30 days', () => {
    expect(focusRange('month', new Date(2026, 11, 12))).toEqual({ from: '2026-11-13', to: '2026-12-12' });
  });

  it('crosses months and years by the calendar', () => {
    expect(focusRange('week', new Date(2027, 0, 3))).toEqual({ from: '2026-12-28', to: '2027-01-03' });
    expect(focusRange('month', new Date(2026, 2, 1))).toEqual({ from: '2026-01-31', to: '2026-03-01' });
  });

  it('is never longer than the month the backend accepts', () => {
    const { from, to } = focusRange('month', new Date(2026, 4, 31));
    const days = (new Date(to).getTime() - new Date(from).getTime()) / 86_400_000 + 1;

    expect(days).toBeLessThanOrEqual(31);
  });
});
