import { Skeleton } from '@/shared/ui/Skeleton';
import styles from './Graphs.module.css';

/** The dashboard's layout, empty, while the summary loads. */
const GraphsSkeleton = () => (
  <div className={styles.dashboard} aria-hidden="true">
    <div className={styles.kpis}>
      {[0, 1, 2, 3].map((slot) => (
        <div className={styles.skeletonKpi} key={slot}>
          <Skeleton height="100%" radius={16} />
        </div>
      ))}
    </div>
    <div className={styles.grid}>
      <div className={`${styles.radar} ${styles.skeletonPanel}`}><Skeleton height="100%" radius={16} /></div>
      <div className={`${styles.trend} ${styles.skeletonPanel}`}><Skeleton height="100%" radius={16} /></div>
    </div>
  </div>
);

export default GraphsSkeleton;
