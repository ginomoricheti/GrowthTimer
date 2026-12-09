import type { GoalGet, ProjectGet } from '@/shared/types';

/** How far a goal is, as a whole percentage between 0 and 100. */
export const progressPercent = ({ targetMinutes, completedMinutes }: Pick<GoalGet, 'targetMinutes' | 'completedMinutes'>): number => {
  if (targetMinutes <= 0) return 0;
  return Math.min(100, Math.floor((completedMinutes / targetMinutes) * 100));
};

/** The goal a project is working towards now: the first one not yet completed. */
export const activeGoal = (goals: GoalGet[] | undefined): GoalGet | undefined =>
  goals?.find((goal) => !goal.isCompleted);

export type AllocationSlice = {
  key: string;
  label: string;
  minutes: number;
  /** Whole percentage of the project's time. */
  share: number;
};

/** Where a project's time went: one slice per goal that got time, then what had no goal. */
export const allocateMinutes = ({ goals, totalTimeMinutes }: Pick<ProjectGet, 'goals' | 'totalTimeMinutes'>): AllocationSlice[] => {
  if (totalTimeMinutes <= 0) return [];

  const share = (minutes: number) => Math.min(100, Math.round((minutes / totalTimeMinutes) * 100));

  const slices: AllocationSlice[] = (goals ?? [])
    .filter((goal) => goal.completedMinutes > 0)
    .sort((a, b) => b.completedMinutes - a.completedMinutes)
    .map((goal) => ({ key: `goal-${goal.id}`, label: goal.title, minutes: goal.completedMinutes, share: share(goal.completedMinutes) }));

  const assigned = slices.reduce((sum, slice) => sum + slice.minutes, 0);
  const unassigned = totalTimeMinutes - assigned;
  if (unassigned > 0) {
    slices.push({ key: 'no-goal', label: 'No goal', minutes: unassigned, share: share(unassigned) });
  }
  return slices;
};
