import type { ProjectGet } from '@/shared/types';
import { formatDuration } from '@/shared/utils/duration';
import { describeRatio, MIN_CLOSED_GOALS, outcomeStats, type OutcomeRow } from '@/shared/utils/goalOutcomes';
import styles from './GoalOutcomes.module.css';

const Row = ({ row }: { row: OutcomeRow }) => (
  <li className={styles.row}>
    <span className={styles.name}>{row.name}</span>
    <span className={styles.result}>
      {row.achieved} of {row.closed} achieved · {describeRatio(row.ratio)}
    </span>
    <span className={styles.detail}>
      {formatDuration(row.actualMinutes)} for {formatDuration(row.estimatedMinutes)} estimated
    </span>
  </li>
);

/**
 * How the goals the person closed went: how many were achieved and how the time compares with
 * the estimate, overall and per category. It shows up only once there are enough closed goals:
 * a couple of them are luck, not a habit.
 */
const GoalOutcomes = ({ projects }: { projects: ProjectGet[] }) => {
  const { overall, byCategory } = outcomeStats(projects);

  if (!overall) {
    return (
      <p className={styles.empty}>
        Close a goal as achieved or not achieved when you are done with it. After {MIN_CLOSED_GOALS} closed goals
        you will see how far off your estimates usually are.
      </p>
    );
  }

  // One category holding every closed goal would repeat the first row.
  const categories = byCategory.length === 1 && byCategory[0].closed === overall.closed ? [] : byCategory;

  return (
    <ul className={styles.list}>
      <Row row={overall} />
      {categories.map((row) => (
        <Row key={row.id} row={row} />
      ))}
    </ul>
  );
};

export default GoalOutcomes;
