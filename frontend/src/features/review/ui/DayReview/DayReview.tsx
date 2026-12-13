import { useMemo } from 'react';
import { Dialog } from '@headlessui/react';
import { usePomodoros, useProjects } from '@/shared/context/AppDataContext';
import AnchoredPanel from '@/shared/ui/AnchoredPanel';
import dialog from '@/shared/ui/dialog.module.css';
import { formatDuration } from '@/shared/utils/duration';
import IntentionList from '../../../intentions/ui/IntentionList/IntentionList';
import ThoughtReview from '../../../thoughts/ui/ThoughtReview/ThoughtReview';
import { buildDayReview } from '../../dayReview';
import styles from './DayReview.module.css';

type DayReviewProps = {
  isOpen: boolean;
  onClose: () => void;
};

const percent = (completed: number, target: number) =>
  target <= 0 ? 0 : Math.min(100, Math.round((completed / target) * 100));

/**
 * A look back at today before closing the day: what was worked on, how the goals moved,
 * what was written down, and the thoughts parked that are still open.
 */
const DayReview = ({ isOpen, onClose }: DayReviewProps) => {
  const { pomodoros } = usePomodoros();
  const { projects } = useProjects();
  // Today is read when the dialog opens: it must be the day it is then, not when the app started.
  const review = useMemo(
    () => (isOpen ? buildDayReview(pomodoros, projects, new Date()) : null),
    [isOpen, pomodoros, projects]
  );

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <div className={dialog.overlay} />
      <div className={dialog.wrap}>
        <AnchoredPanel className={`${dialog.panel} ${dialog.scroll}`}>
          <Dialog.Title className={dialog.title}>Your day</Dialog.Title>

          <IntentionList />

          {review && review.sessions === 0 && <p className={dialog.text}>Nothing recorded today yet.</p>}

          {review && review.sessions > 0 && (
            <>
              <p className={styles.total}>
                <strong>{formatDuration(review.minutes)}</strong> in {review.sessions}{' '}
                {review.sessions === 1 ? 'session' : 'sessions'}
              </p>

              <section aria-label="Projects today">
                <h3 className={styles.heading}>Projects</h3>
                <ul className={styles.list}>
                  {review.projects.map(({ project, minutes }) => (
                    <li key={project} className={styles.row}>
                      <span>{project}</span>
                      <span className={styles.muted}>{formatDuration(minutes)}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {review.goals.length > 0 && (
                <section aria-label="Goals today">
                  <h3 className={styles.heading}>Goals</h3>
                  <ul className={styles.list}>
                    {review.goals.map((goal) => (
                      <li key={goal.id} className={styles.row}>
                        <span>
                          {goal.title}
                          <span className={styles.muted}> · {goal.projectName}</span>
                        </span>
                        <span className={styles.muted}>
                          +{formatDuration(goal.todayMinutes)} · {percent(goal.completedMinutes, goal.targetMinutes)}%
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {review.notes.length > 0 && (
                <section aria-label="Notes today">
                  <h3 className={styles.heading}>What you got done</h3>
                  <ul className={styles.list}>
                    {review.notes.map((note) => (
                      <li key={`${note.time}-${note.note}`} className={styles.note}>
                        <span className={styles.muted}>
                          {note.time} · {note.project}
                          {note.task ? ` · ${note.task}` : ''}
                        </span>
                        <span>{note.note}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}

          <div className={styles.thoughts}>
            <ThoughtReview />
          </div>

          <div className={dialog.actions}>
            <button className={`${dialog.btn} ${dialog.primary}`} onClick={onClose}>
              Close the day
            </button>
          </div>
        </AnchoredPanel>
      </div>
    </Dialog>
  );
};

export default DayReview;
