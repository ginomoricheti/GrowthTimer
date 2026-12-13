/** How a goal with a deadline is doing; derived by the backend from the sessions. */
export interface GoalPace {
  status: 'onTrack' | 'behind' | 'completed' | 'overdue';
  /** Days left to work on it, today included; 0 once the deadline has passed. */
  daysLeft: number;
  remainingMinutes: number;
  /** What each remaining day needs to reach the target on time. */
  requiredMinutesPerDay: number;
  last7DaysMinutes: number;
  /** How much short of the needed pace the last 7 days fell. */
  behindMinutes: number;
}

/** How the person closed a goal: said by them, not derived from the time it took. */
export type GoalOutcome = 'achieved' | 'missed';

export interface GoalGet {
  id: number;
  title: string;
  targetMinutes: number;
  completedMinutes: number;
  isCompleted: boolean;
  createdAt: string;
  updatedAt: string;
  /** Local day, 'YYYY-MM-DD'. */
  dueDate?: string | null;
  /** Only open goals with a due date have one. */
  pace?: GoalPace | null;
  /** Set once the person closes the goal; its estimate is then what the time is compared with. */
  outcome?: GoalOutcome | null;
  /** Local time it was closed, 'YYYY-MM-DD HH:MM:SS'. */
  closedAt?: string | null;
}

export interface GoalPost {
  title: string;
  idProject: number;
  targetMinutes: number;
  /** Optional deadline, 'YYYY-MM-DD'; it cannot be in the past. */
  dueDate?: string;
}

export interface GoalPut {
  id: number;
  title: string;
  targetMinutes: number;
  /** The deadline after the edit; null removes it. */
  dueDate?: string | null;
}