import { Skeleton } from '@/shared/ui/Skeleton';
import styles from './Card.module.css';

/** The shape of a project card while the projects load. */
const CardSkeleton = () => (
  <div className={styles.cardBox} aria-hidden="true">
    <Skeleton width={28} height={14} className={styles.skeletonTime} />
    <Skeleton width="70%" height={18} />
    <div className={styles.skeletonLines}>
      <Skeleton width="85%" height={11} />
      <Skeleton width="60%" height={11} />
    </div>
  </div>
);

export default CardSkeleton;
