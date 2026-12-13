import type { GoalGet, ProjectGet } from '@/shared/types';
import { formatDuration } from './duration';

/** Fewer closed goals than this say nothing about how someone plans: it would be luck. */
export const MIN_CLOSED_GOALS = 3;

/** Within this share of the estimate counts as on target. */
const ON_TARGET_TOLERANCE = 0.1;

/** A goal the person has given a verdict on. */
export const isClosed = (goal: Pick<GoalGet, 'outcome'>): boolean => Boolean(goal.outcome);

/** Actual over estimated minutes: 0.9 means it took 10% less than planned. */
export const goalRatio = ({ completedMinutes, targetMinutes }: Pick<GoalGet, 'completedMinutes' | 'targetMinutes'>): number =>
  targetMinutes > 0 ? completedMinutes / targetMinutes : 0;

/** "27h of 30h · 0.9× the estimate": what a closed goal took against what was planned. */
export const closedSummary = (goal: GoalGet): string => {
  const ratio = goalRatio(goal);
  return `${formatDuration(goal.completedMinutes)} of ${formatDuration(goal.targetMinutes)} · ${describeRatio(ratio)}`;
};

const isOnTarget = (ratio: number): boolean => Math.abs(ratio - 1) <= ON_TARGET_TOLERANCE;

/** "on target", "0.9× the estimate", "1.4× the estimate". */
export const describeRatio = (ratio: number): string =>
  isOnTarget(ratio) ? 'on target' : `${ratio.toFixed(1)}× the estimate`;

export interface OutcomeRow {
  /** Category id, or null for the row of every goal. */
  id: number | null;
  name: string;
  closed: number;
  achieved: number;
  estimatedMinutes: number;
  actualMinutes: number;
  ratio: number;
}

const summarize = (id: number | null, name: string, goals: GoalGet[]): OutcomeRow => {
  const estimatedMinutes = goals.reduce((sum, goal) => sum + goal.targetMinutes, 0);
  const actualMinutes = goals.reduce((sum, goal) => sum + goal.completedMinutes, 0);
  return {
    id,
    name,
    closed: goals.length,
    achieved: goals.filter((goal) => goal.outcome === 'achieved').length,
    estimatedMinutes,
    actualMinutes,
    ratio: estimatedMinutes > 0 ? actualMinutes / estimatedMinutes : 0,
  };
};

export interface OutcomeStats {
  /** Every closed goal together; null until there are enough of them. */
  overall: OutcomeRow | null;
  /** Categories with enough closed goals, the best sampled first. */
  byCategory: OutcomeRow[];
}

/**
 * How the closed goals went, against their estimates: how many were achieved and how far
 * off the time was. A row shows up only once it has enough goals to be meaningful.
 */
export const outcomeStats = (projects: ProjectGet[]): OutcomeStats => {
  const closed = projects.flatMap((project) =>
    (project.goals ?? []).filter(isClosed).map((goal) => ({ goal, project }))
  );

  const byId = new Map<number, { name: string; goals: GoalGet[] }>();
  for (const { goal, project } of closed) {
    const group = byId.get(project.idCategory) ?? { name: project.categoryName, goals: [] };
    group.goals.push(goal);
    byId.set(project.idCategory, group);
  }

  return {
    overall:
      closed.length >= MIN_CLOSED_GOALS ? summarize(null, 'All goals', closed.map(({ goal }) => goal)) : null,
    byCategory: [...byId.entries()]
      .filter(([, group]) => group.goals.length >= MIN_CLOSED_GOALS)
      .map(([id, group]) => summarize(id, group.name, group.goals))
      .sort((a, b) => b.closed - a.closed || a.name.localeCompare(b.name)),
  };
};

/**
 * What past goals say about a new estimate in a category: its own history when it has enough,
 * otherwise everything closed so far; null when there is not enough to say anything.
 */
export const estimateHint = (stats: OutcomeStats, categoryId: number | undefined): string | null => {
  const row = stats.byCategory.find((item) => item.id === categoryId) ?? stats.overall;
  if (!row) return null;
  const where = row.id === null ? 'Your closed goals' : `Your closed ${row.name} goals`;
  const verdict = isOnTarget(row.ratio) ? 'came out on target' : `took ${describeRatio(row.ratio)}`;
  return `${where} ${verdict} (${row.closed} goals).`;
};
