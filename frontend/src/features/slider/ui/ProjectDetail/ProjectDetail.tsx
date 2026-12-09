import { useEffect, useRef } from 'react';
import type { ProjectGet } from '@/shared/types';
import { formatDuration } from '@/shared/utils/duration';
import { activeGoal, allocateMinutes, progressPercent } from '@/shared/utils/goals';
import { staggerStyle } from '@/shared/ui/stagger';
import styles from './ProjectDetail.module.css';

type ProjectDetailProps = {
  project: ProjectGet;
  onClose: () => void;
  /** Same name as the card it grew from, so the browser morphs one into the other. */
  viewTransitionName?: string;
};

/** A project's goals and where its time went; the card it opens from morphs into it. */
const ProjectDetail = ({ project, onClose, viewTransitionName }: ProjectDetailProps) => {
  const closeRef = useRef<HTMLButtonElement>(null);
  const color = project.color ?? '#53ae5e';
  const goals = project.goals ?? [];
  const current = activeGoal(goals);
  const allocation = allocateMinutes(project);

  useEffect(() => {
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <section
      className={styles.panel}
      style={{ viewTransitionName }}
      role="dialog"
      aria-modal="true"
      aria-label={`${project.name} details`}
    >
      <header className={styles.header}>
        <div>
          <h2 className={styles.title}>{project.name}</h2>
          <p className={styles.subtitle}>
            {project.categoryName} · {formatDuration(project.totalTimeMinutes)} in total
          </p>
        </div>
        <button ref={closeRef} type="button" className={styles.close} onClick={onClose} aria-label="Close details">
          ×
        </button>
      </header>

      <div className={styles.columns}>
        <section aria-labelledby="goals-heading">
          <h3 id="goals-heading" className={styles.heading}>Goals</h3>
          {goals.length === 0 ? (
            <p className={styles.empty}>No goals yet.</p>
          ) : (
            <ul className={styles.list}>
              {goals.map((goal, index) => {
                const percent = progressPercent(goal);
                const isActive = goal.id === current?.id;
                return (
                  <li key={goal.id} className="stagger-item" style={staggerStyle(index)} data-active={isActive || undefined}>
                    <div className={styles.row}>
                      <span>
                        {goal.title}
                        {isActive && <span className={styles.badge}>Active</span>}
                        {goal.isCompleted && <span className={styles.badge}>Done</span>}
                      </span>
                      <span className={styles.muted}>
                        {formatDuration(goal.completedMinutes)} / {formatDuration(goal.targetMinutes)}
                      </span>
                    </div>
                    <div
                      className={styles.track}
                      role="progressbar"
                      aria-label={`${goal.title} progress`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={percent}
                    >
                      <div className={styles.fill} style={{ width: `${percent}%`, background: color }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="allocation-heading">
          <h3 id="allocation-heading" className={styles.heading}>Where the time went</h3>
          {allocation.length === 0 ? (
            <p className={styles.empty}>No sessions yet.</p>
          ) : (
            <ul className={styles.list}>
              {allocation.map((slice, index) => (
                <li key={slice.key} className="stagger-item" style={staggerStyle(index)}>
                  <div className={styles.row}>
                    <span>{slice.label}</span>
                    <span className={styles.muted}>
                      {formatDuration(slice.minutes)} · {slice.share}%
                    </span>
                  </div>
                  <div className={styles.track} aria-hidden="true">
                    <div className={styles.fill} style={{ width: `${slice.share}%`, background: color, opacity: 0.75 }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </section>
  );
};

export default ProjectDetail;
