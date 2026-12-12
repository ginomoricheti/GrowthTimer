import { toast } from 'react-toastify';
import { useThoughts } from '@/shared/context/AppDataContext';
import type { ThoughtStatus } from '@/shared/types';
import { getErrorMessage } from '@/shared/utils/errors';
import styles from './ThoughtReview.module.css';

/**
 * The parked thoughts still open, to go through after a block: each one is done,
 * let go of, or simply left here for later.
 */
const ThoughtReview = () => {
  const { thoughts, setThoughtStatus } = useThoughts();
  if (thoughts.length === 0) return null;

  const resolve = (id: number, status: ThoughtStatus) =>
    setThoughtStatus(id, status).catch((error) => toast.error(getErrorMessage(error)));

  return (
    <section className={styles.review} aria-labelledby="thought-review-title">
      <h4 id="thought-review-title" className={styles.title}>Parked thoughts</h4>
      <ul className={styles.list}>
        {thoughts.map((thought) => (
          <li key={thought.id} className={styles.item}>
            <span className={styles.text}>{thought.text}</span>
            <button
              type="button"
              className={styles.action}
              aria-label={`Mark as done: ${thought.text}`}
              onClick={() => void resolve(thought.id, 'done')}
            >
              Done
            </button>
            <button
              type="button"
              className={styles.action}
              aria-label={`Let go of: ${thought.text}`}
              onClick={() => void resolve(thought.id, 'dropped')}
            >
              Let go
            </button>
          </li>
        ))}
      </ul>
      <p className={styles.hint}>What you leave here stays for later.</p>
    </section>
  );
};

export default ThoughtReview;
