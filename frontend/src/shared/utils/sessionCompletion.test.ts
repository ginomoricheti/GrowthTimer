import { describe, expect, it } from 'vitest';
import { buildCompletion } from './sessionCompletion';

const goal = (completedMinutes: number, targetMinutes = 600) => ({ title: 'Spring', completedMinutes, targetMinutes });

describe('buildCompletion', () => {
  it('has no goal progress for a session that did not count towards a goal', () => {
    expect(buildCompletion({ minutes: 50, projectName: 'Java', goal: null })).toEqual({
      minutes: 50,
      projectName: 'Java',
      goal: null,
      milestone: null,
    });
  });

  it('reports where the goal was and where it is now', () => {
    const { goal: progress } = buildCompletion({ minutes: 60, projectName: 'Java', goal: goal(90) });

    expect(progress).toMatchObject({
      completedMinutes: 150,
      previousPercent: 15,
      percent: 25,
      remainingMinutes: 450,
    });
  });

  it('is not a milestone while no mark is crossed', () => {
    expect(buildCompletion({ minutes: 30, projectName: 'Java', goal: goal(90) }).milestone).toBeNull();
  });

  it('is a milestone when a progress mark is crossed', () => {
    expect(buildCompletion({ minutes: 60, projectName: 'Java', goal: goal(90) }).milestone).toEqual({
      kind: 'progress',
      percent: 25,
    });
  });

  it('celebrates only the biggest mark when one session crosses several', () => {
    expect(buildCompletion({ minutes: 400, projectName: 'Java', goal: goal(90) }).milestone).toEqual({
      kind: 'progress',
      percent: 75,
    });
  });

  it('does not celebrate a mark that was already behind', () => {
    expect(buildCompletion({ minutes: 10, projectName: 'Java', goal: goal(150) }).milestone).toBeNull();
  });

  it('is a goal completed milestone when the target is reached, with nothing left', () => {
    const completion = buildCompletion({ minutes: 60, projectName: 'Java', goal: goal(540) });

    expect(completion.milestone).toEqual({ kind: 'goal-completed' });
    expect(completion.goal).toMatchObject({ percent: 100, remainingMinutes: 0 });
  });

  it('keeps the remaining time at zero when the session overshoots the target', () => {
    expect(buildCompletion({ minutes: 100, projectName: 'Java', goal: goal(550) }).goal?.remainingMinutes).toBe(0);
  });
});
