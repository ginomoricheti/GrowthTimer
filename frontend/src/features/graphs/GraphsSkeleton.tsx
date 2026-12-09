import { Skeleton } from '@/shared/ui/Skeleton';
import styles from './Graphs.module.css';

/** The charts' layout, empty, while the summary loads. */
const GraphsSkeleton = () => (
  <div className={styles.graphsSection} aria-hidden="true">
    <div className={styles.skeletonMain}>
      <Skeleton height="100%" radius={12} />
    </div>
    <div className={styles.secondaryGraphsSection}>
      <Skeleton width={220} height={160} radius={12} />
      <Skeleton width={220} height={160} radius={12} />
    </div>
  </div>
);

export default GraphsSkeleton;
