import { formatDuration } from '@/shared/utils/duration';
import { maxEstimatePomodoros } from '@/shared/utils/estimates';
import styles from './EstimateField.module.css';

type EstimateFieldProps = {
  /** Pomodoros expected; 0 means no estimate. */
  pomodoros: number;
  /** The length of the pomodoro about to run: the estimate is counted in these. */
  pomodoroMinutes: number;
  onChange: (pomodoros: number) => void;
};

/** How many pomodoros the user expects this block to take: optional, and compared with the real time afterwards. */
const EstimateField = ({ pomodoros, pomodoroMinutes, onChange }: EstimateFieldProps) => {
  const max = maxEstimatePomodoros(pomodoroMinutes);

  return (
    <div className={styles.estimate} role="group" aria-label="Estimate in pomodoros (optional)">
      <span>I expect this to take</span>
      <button
        type="button"
        className={styles.step}
        aria-label="Fewer pomodoros"
        disabled={pomodoros === 0}
        onClick={() => onChange(pomodoros - 1)}
      >
        −
      </button>
      <span className={styles.count} data-testid="pomodoro-count" aria-live="polite">{pomodoros === 0 ? '–' : pomodoros}</span>
      <button
        type="button"
        className={styles.step}
        aria-label="More pomodoros"
        disabled={pomodoros >= max}
        onClick={() => onChange(pomodoros + 1)}
      >
        +
      </button>
      <span>{pomodoros === 1 ? 'pomodoro' : 'pomodoros'}</span>
      {pomodoros > 0 && (
        <span className={styles.total}>
          × {pomodoroMinutes} min = {formatDuration(pomodoros * pomodoroMinutes)}
        </span>
      )}
    </div>
  );
};

export default EstimateField;
