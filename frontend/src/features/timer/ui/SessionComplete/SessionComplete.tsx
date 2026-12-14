import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCheck, faTrophy } from '@fortawesome/free-solid-svg-icons';
import { formatDuration } from '@/shared/utils/duration';
import type { SessionCompletion } from '@/shared/utils/sessionCompletion';
import styles from './SessionComplete.module.css';

/** Long enough to read; a milestone stays a bit longer. */
const AUTO_DISMISS_MS = 6000;
const MILESTONE_DISMISS_MS = 9000;
/** How long it takes to sink back out, the way it rose in (see `sink` in the stylesheet). */
const EXIT_MS = 320;

type SessionCompleteProps = {
  completion: SessionCompletion;
  onDismiss: () => void;
};

const headline = ({ milestone }: SessionCompletion): string => {
  if (milestone?.kind === 'goal-completed') return 'Goal completed!';
  if (milestone?.kind === 'progress') return `${milestone.percent}% of your goal`;
  return 'Session saved';
};

/**
 * What the user sees as the session ends: calm for a regular session, a bit
 * exaggerated for a milestone. It does not take focus or block anything, and
 * goes away by itself.
 */
const SessionComplete = ({ completion, onDismiss }: SessionCompleteProps) => {
  const { minutes, projectName, goal, milestone } = completion;
  const [paused, setPaused] = useState(false);
  // Leaving is the arrival played backwards: the card is only taken away once it has sunk.
  const [leaving, setLeaving] = useState(false);

  // The bar starts where the goal was and moves to where it is now.
  const [percent, setPercent] = useState(goal?.previousPercent ?? 0);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setPercent(goal?.percent ?? 0));
    return () => cancelAnimationFrame(frame);
  }, [goal?.percent]);

  // The parent re-renders on every tick of the timer; that must not restart the countdown.
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  });

  const isMilestone = milestone !== null;
  useEffect(() => {
    if (paused || leaving) return;
    const timeout = setTimeout(() => setLeaving(true), isMilestone ? MILESTONE_DISMISS_MS : AUTO_DISMISS_MS);
    return () => clearTimeout(timeout);
  }, [paused, leaving, isMilestone]);

  useEffect(() => {
    if (!leaving) return;
    const timeout = setTimeout(() => dismiss.current(), EXIT_MS);
    return () => clearTimeout(timeout);
  }, [leaving]);

  // Rendered in <body>: the page slider is transformed, and a transformed ancestor
  // becomes the containing block of `position: fixed`, which would pin the card to
  // the seam between the two views instead of the window.
  return createPortal(
    <div
      className={`${styles.card} ${milestone ? styles.milestone : ''} ${leaving ? styles.leaving : ''}`}
      role="status"
      aria-live="polite"
      data-milestone={milestone?.kind}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <span className={styles.icon} aria-hidden="true">
        <FontAwesomeIcon icon={milestone ? faTrophy : faCheck} />
      </span>

      <div className={styles.body}>
        <p className={styles.headline}>{headline(completion)}</p>
        <p className={styles.detail}>
          {formatDuration(minutes)} on {projectName}
        </p>

        {goal && (
          <>
            <div
              className={styles.track}
              role="progressbar"
              aria-label={`${goal.title} progress`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={goal.percent}
            >
              <div className={styles.fill} style={{ width: `${percent}%` }} />
            </div>
            <p className={styles.detail}>
              {goal.title}: {goal.percent}%
              {goal.remainingMinutes > 0 ? ` · ${formatDuration(goal.remainingMinutes)} to go` : ' · done'}
            </p>
          </>
        )}
      </div>

      <button type="button" className={styles.close} onClick={() => setLeaving(true)} aria-label="Dismiss">
        ×
      </button>
    </div>,
    document.body,
  );
};

export default SessionComplete;
