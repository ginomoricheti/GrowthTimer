import { progressPercent } from './goals';

/** Progress marks worth celebrating; the last one is the goal itself. */
const MILESTONES = [25, 50, 75, 100] as const;

export type GoalProgress = {
  title: string;
  completedMinutes: number;
  targetMinutes: number;
  /** Before and after the session, as whole percentages. */
  previousPercent: number;
  percent: number;
  remainingMinutes: number;
};

export type Milestone = { kind: 'goal-completed' } | { kind: 'progress'; percent: number };

export type SessionCompletion = {
  minutes: number;
  projectName: string;
  /** Absent when the session did not count towards a goal. */
  goal: GoalProgress | null;
  /** The biggest mark this session crossed, if any. */
  milestone: Milestone | null;
};

type CompletionInput = {
  minutes: number;
  projectName: string;
  /** The goal as it was before the session was saved. */
  goal: { title: string; completedMinutes: number; targetMinutes: number } | null;
};

/** What to tell the user once a session is saved: how far the goal got, and whether that is a milestone. */
export const buildCompletion = ({ minutes, projectName, goal }: CompletionInput): SessionCompletion => {
  if (!goal) return { minutes, projectName, goal: null, milestone: null };

  const completedMinutes = goal.completedMinutes + minutes;
  const previousPercent = progressPercent(goal);
  const percent = progressPercent({ targetMinutes: goal.targetMinutes, completedMinutes });

  const crossed = MILESTONES.filter((mark) => previousPercent < mark && percent >= mark);
  const biggest = crossed[crossed.length - 1];

  return {
    minutes,
    projectName,
    goal: {
      title: goal.title,
      completedMinutes,
      targetMinutes: goal.targetMinutes,
      previousPercent,
      percent,
      remainingMinutes: Math.max(goal.targetMinutes - completedMinutes, 0),
    },
    milestone: biggest === undefined ? null : biggest === 100 ? { kind: 'goal-completed' } : { kind: 'progress', percent: biggest },
  };
};
