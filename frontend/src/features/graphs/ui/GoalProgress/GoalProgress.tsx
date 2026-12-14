import type { ProjectGet } from '@/shared/types';
import { dueSummary, paceSummary, progressPercent } from '@/shared/utils/goals';
import { formatDuration } from '@/shared/utils/duration';
import styles from './GoalProgress.module.css';

type GoalProgressProps = {
  projects: ProjectGet[];
  /** How many goals to list. */
  limit?: number;
};

const FALLBACK_COLOR = '#9CA3AF';

/** The goals still open, the closest to done first, as thin progress bars. */
const GoalProgress = ({ projects, limit = 6 }: GoalProgressProps) => {
  const rows = projects
    .filter((project) => !project.archived)
    .flatMap((project) =>
      (project.goals ?? [])
        .filter((goal) => !goal.isCompleted && !goal.outcome && goal.targetMinutes > 0)
        .map((goal) => ({ goal, project, percent: progressPercent(goal) }))
    )
    .sort((a, b) => b.percent - a.percent)
    .slice(0, limit);

  if (rows.length === 0) {
    return <p className={styles.empty}>No goals in progress. Create one from the sidebar.</p>;
  }

  return (
    <ul className={styles.list}>
      {rows.map(({ goal, project, percent }) => (
        <li key={goal.id} className={styles.row}>
          <div className={styles.head}>
            <span className={styles.title}>{goal.title}</span>
            <span className={styles.percent}>{percent}%</span>
          </div>
          <div
            className={styles.track}
            role="progressbar"
            aria-label={`${goal.title}, ${project.name}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <div className={styles.fill} style={{ width: `${percent}%`, backgroundColor: project.color ?? FALLBACK_COLOR }} />
          </div>
          <span className={styles.meta}>
            {project.name} · {formatDuration(goal.completedMinutes)} of {formatDuration(goal.targetMinutes)}
          </span>
          {goal.dueDate && goal.pace && (
            <span className={styles.pace} data-status={goal.pace.status}>
              {dueSummary(goal.dueDate, goal.pace)}
              {paceSummary(goal.pace) && ` · ${paceSummary(goal.pace)}`}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
};

export default GoalProgress;
