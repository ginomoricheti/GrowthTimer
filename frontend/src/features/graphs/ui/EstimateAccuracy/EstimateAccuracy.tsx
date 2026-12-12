import type { EstimateAccuracy as EstimateAccuracyData } from '@/shared/types';
import { accuracyRows, describeRatio, MIN_ESTIMATE_SAMPLES, type AccuracyRow } from '@/shared/utils/estimates';
import styles from './EstimateAccuracy.module.css';

const Group = ({ title, rows }: { title: string; rows: AccuracyRow[] }) =>
  rows.length === 0 ? null : (
    <section aria-label={title}>
      <h4 className={styles.group}>{title}</h4>
      <ul className={styles.list}>
        {rows.map((row) => (
          <li key={row.id} className={styles.row}>
            <span className={styles.name}>{row.name}</span>
            <span className={styles.result}>{describeRatio(row.ratio)}</span>
            <span className={styles.samples}>{row.samples} sessions</span>
          </li>
        ))}
      </ul>
    </section>
  );

/**
 * How far off the estimates were, per project and per category. A group shows up only
 * once it has enough estimated sessions: a couple of them are luck, not a habit.
 */
const EstimateAccuracy = ({ data }: { data: EstimateAccuracyData | undefined }) => {
  const projects = accuracyRows(data?.byProject ?? []);
  const categories = accuracyRows(data?.byCategory ?? []);

  if (projects.length === 0 && categories.length === 0) {
    return (
      <p className={styles.empty}>
        Estimate a block before you start it. With {MIN_ESTIMATE_SAMPLES} estimated sessions in a project
        you will see how far off your plans usually are.
      </p>
    );
  }

  return (
    <div className={styles.groups}>
      <Group title="By project" rows={projects} />
      <Group title="By category" rows={categories} />
    </div>
  );
};

export default EstimateAccuracy;
