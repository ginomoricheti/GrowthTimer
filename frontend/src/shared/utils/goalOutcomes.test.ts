import { describe, expect, it } from 'vitest';
import type { GoalGet, GoalOutcome, ProjectGet } from '@/shared/types';
import { closedSummary, describeRatio, estimateHint, goalRatio, isClosed, MIN_CLOSED_GOALS, outcomeStats } from './goalOutcomes';

let nextId = 1;
const goal = (target: number, done: number, outcome?: GoalOutcome): GoalGet => ({
  id: nextId++,
  title: 'Goal',
  targetMinutes: target,
  completedMinutes: done,
  isCompleted: done >= target,
  createdAt: '',
  updatedAt: '',
  outcome,
});

const project = (idCategory: number, categoryName: string, goals: GoalGet[]): ProjectGet => ({
  id: nextId++,
  name: 'Project',
  idCategory,
  categoryName,
  archived: false,
  totalTimeMinutes: 0,
  goals,
});

describe('a closed goal', () => {
  it('is told apart by its outcome, not by the time reaching the estimate', () => {
    expect(isClosed(goal(100, 100))).toBe(false);
    expect(isClosed(goal(100, 20, 'missed'))).toBe(true);
  });

  it('compares the time it took with its estimate', () => {
    expect(goalRatio(goal(1800, 1620))).toBeCloseTo(0.9);
    expect(closedSummary(goal(1800, 1620, 'achieved'))).toBe('27h of 30h · on target');
    expect(closedSummary(goal(1800, 1260, 'achieved'))).toBe('21h of 30h · 0.7× the estimate');
    expect(describeRatio(1.4)).toBe('1.4× the estimate');
  });
});

describe('outcomeStats', () => {
  it('says nothing until there are enough closed goals', () => {
    const projects = [project(1, 'Studies', [goal(60, 50, 'achieved'), goal(60, 60, 'missed'), goal(60, 30)])];

    expect(MIN_CLOSED_GOALS).toBe(3);
    expect(outcomeStats(projects)).toEqual({ overall: null, byCategory: [] });
  });

  it('counts the achieved goals and the time against the estimate, overall and per category', () => {
    const projects = [
      project(1, 'Studies', [goal(1800, 1620, 'achieved'), goal(600, 900, 'missed'), goal(600, 600, 'achieved')]),
      project(2, 'Work', [goal(60, 60, 'achieved'), goal(60, 90, 'achieved')]),
      project(1, 'Studies', [goal(100, 10)]), // open: not counted
    ];

    const { overall, byCategory } = outcomeStats(projects);

    expect(overall).toMatchObject({ closed: 5, achieved: 4, estimatedMinutes: 3120, actualMinutes: 3270 });
    expect(overall!.ratio).toBeCloseTo(3270 / 3120);
    // Work has only two closed goals: not enough to be shown on its own.
    expect(byCategory).toHaveLength(1);
    expect(byCategory[0]).toMatchObject({ id: 1, name: 'Studies', closed: 3, achieved: 2 });
  });
});

describe('estimateHint', () => {
  const studies = project(1, 'Studies', [goal(100, 90, 'achieved'), goal(100, 80, 'achieved'), goal(100, 90, 'achieved')]);

  it('uses the category history when it has enough goals', () => {
    expect(estimateHint(outcomeStats([studies]), 1)).toBe('Your closed Studies goals took 0.9× the estimate (3 goals).');
  });

  it('falls back to every closed goal for a category without history', () => {
    expect(estimateHint(outcomeStats([studies]), 7)).toBe('Your closed goals took 0.9× the estimate (3 goals).');
  });

  it('is silent without enough goals', () => {
    expect(estimateHint(outcomeStats([]), 1)).toBeNull();
  });

  it('reads well when the estimates were right', () => {
    const exact = project(1, 'Studies', [goal(100, 100, 'achieved'), goal(100, 100, 'achieved'), goal(100, 100, 'achieved')]);
    expect(estimateHint(outcomeStats([exact]), 1)).toBe('Your closed Studies goals came out on target (3 goals).');
  });
});
