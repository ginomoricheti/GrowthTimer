import { useMemo } from 'react';
import { faCalendarDay } from '@fortawesome/free-solid-svg-icons';
import { usePomodoros, useProjects } from '@/shared/context/AppDataContext';
import FloatingBubble from '@/shared/ui/FloatingBubble';
import { formatDuration } from '@/shared/utils/duration';
import IntentionList from '../../../intentions/ui/IntentionList/IntentionList';
import ThoughtReview from '../../../thoughts/ui/ThoughtReview/ThoughtReview';
import { buildDayReview } from '../../dayReview';
import styles from './DayReview.module.css';

const percent = (completed: number, target: number) =>
  target <= 0 ? 0 : Math.min(100, Math.round((completed / target) * 100));

/**
 * A look back at today, in a bubble that opens on hover: what was worked on, how the goals
 * moved, what was written down, and the thoughts parked that are still open.
 */
const DayReview = () => {
  const { pomodoros } = usePomodoros();
  const { projects } = useProjects();
  // Today is the day it is now, not the one the app started on: the key changes at midnight.
  const today = new Date().toDateString();
  const review = useMemo(() => buildDayReview(pomodoros, projects, new Date(today)), [pomodoros, projects, today]);

  return (
    <FloatingBubble icon={faCalendarDay} label="Your day" width="340px" height="min(70vh, 480px)">
      <h2 className={styles.title}>Your day</h2>

      <IntentionList />

      {review.sessions === 0 && <p className={styles.muted}>Nothing recorded today yet.</p>}

      {review.sessions > 0 && (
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
    </FloatingBubble>
  );
};

export default DayReview;
