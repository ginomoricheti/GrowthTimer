import type { GoalGet, GoalPace, ProjectGet } from '@/shared/types';
import { formatDuration } from './duration';

/** How far a goal is, as a whole percentage between 0 and 100. */
export const progressPercent = ({ targetMinutes, completedMinutes }: Pick<GoalGet, 'targetMinutes' | 'completedMinutes'>): number => {
  if (targetMinutes <= 0) return 0;
  return Math.min(100, Math.floor((completedMinutes / targetMinutes) * 100));
};

/** 'YYYY-MM-DD' as a short local date, e.g. "Dec 20". */
export const formatDueDate = (date: string): string => {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

/** "due Dec 20 (10 days left)" for a goal with a deadline. */
export const dueSummary = (dueDate: string, pace: GoalPace): string => {
  const when = formatDueDate(dueDate);
  if (pace.status === 'overdue') return `was due ${when}`;
  if (pace.daysLeft <= 1) return `due ${pace.daysLeft === 1 ? 'today' : when}`;
  return `due ${when} (${pace.daysLeft} days left)`;
};

/** What the deadline asks for: "needs 45m/day, 1h 30m behind this week". Empty once completed. */
export const paceSummary = (pace: GoalPace): string => {
  switch (pace.status) {
    case 'completed':
      return '';
    case 'overdue':
      return `${formatDuration(pace.remainingMinutes)} still to go`;
    case 'behind':
      return `needs ${formatDuration(pace.requiredMinutesPerDay)}/day, ${formatDuration(pace.behindMinutes)} behind this week`;
    case 'onTrack':
      return `needs ${formatDuration(pace.requiredMinutesPerDay)}/day, on track`;
  }
};

/** The goal a project is working towards now: the first one not yet completed or closed. */
export const activeGoal = (goals: GoalGet[] | undefined): GoalGet | undefined =>
  goals?.find((goal) => !goal.isCompleted && !goal.outcome);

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
