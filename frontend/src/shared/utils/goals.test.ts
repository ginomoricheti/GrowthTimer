import { describe, expect, it } from 'vitest';
import type { GoalGet } from '@/shared/types';
import { activeGoal, allocateMinutes, progressPercent } from './goals';

const goal = (overrides: Partial<GoalGet>): GoalGet => ({
  id: 1,
  title: 'Goal',
  targetMinutes: 600,
  completedMinutes: 0,
  isCompleted: false,
  createdAt: '',
  updatedAt: '',
  ...overrides,
});

describe('progressPercent', () => {
  it('is the completed share, rounded down', () => {
    expect(progressPercent({ targetMinutes: 600, completedMinutes: 200 })).toBe(33);
  });

  it('never goes past 100', () => {
    expect(progressPercent({ targetMinutes: 60, completedMinutes: 90 })).toBe(100);
  });

  it('is 0 for an empty target instead of dividing by zero', () => {
    expect(progressPercent({ targetMinutes: 0, completedMinutes: 10 })).toBe(0);
  });
});

describe('activeGoal', () => {
  it('is the first goal that is not completed', () => {
    const goals = [goal({ id: 1, isCompleted: true }), goal({ id: 2 }), goal({ id: 3 })];
    expect(activeGoal(goals)?.id).toBe(2);
  });

  it('is undefined when everything is done or there are no goals', () => {
    expect(activeGoal([goal({ isCompleted: true })])).toBeUndefined();
    expect(activeGoal(undefined)).toBeUndefined();
  });
});

describe('allocateMinutes', () => {
  it('splits a project time by goal, biggest first, and keeps what had no goal', () => {
    const slices = allocateMinutes({
      totalTimeMinutes: 200,
      goals: [goal({ id: 1, title: 'A', completedMinutes: 40 }), goal({ id: 2, title: 'B', completedMinutes: 120 })],
    });

    expect(slices.map((s) => [s.label, s.minutes, s.share])).toEqual([
      ['B', 120, 60],
      ['A', 40, 20],
      ['No goal', 40, 20],
    ]);
  });

  it('skips goals without time and the no-goal slice when everything is assigned', () => {
    const slices = allocateMinutes({
      totalTimeMinutes: 60,
      goals: [goal({ id: 1, completedMinutes: 60 }), goal({ id: 2, completedMinutes: 0 })],
    });
    expect(slices).toHaveLength(1);
  });

  it('is empty for a project without sessions', () => {
    expect(allocateMinutes({ totalTimeMinutes: 0, goals: [] })).toEqual([]);
  });
});
