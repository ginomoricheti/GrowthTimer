import { useEffect, useId, useMemo, useState } from 'react';
import { Dialog } from '@headlessui/react';
import { faFlagCheckered } from '@fortawesome/free-solid-svg-icons';
import DialogHeader from '@/shared/ui/DialogHeader';
import { toast } from 'react-toastify';
import { getErrorMessage } from '@/shared/utils/errors';
import { useGoals, useProjects } from '@/shared/context/AppDataContext';
import type { GoalGet } from '@/shared/types';
import AnchoredPanel from '@/shared/ui/AnchoredPanel';
import dialog from '@/shared/ui/dialog.module.css';

type EditGoalPopupProps = { isOpen: boolean; onClose: () => void };

/** The fields of one goal. Keyed by goal, so switching starts from that goal's values. */
const EditGoalForm = ({ goal, onClose }: { goal: GoalGet; onClose: () => void }) => {
  const { updateGoal } = useGoals();
  const id = useId();
  const [title, setTitle] = useState(goal.title);
  const [targetHours, setTargetHours] = useState(goal.targetMinutes / 60);
  const [dueDate, setDueDate] = useState(goal.dueDate ?? '');
  const [submitting, setSubmitting] = useState(false);

  const targetMinutes = Math.round(targetHours * 60);
  const changed =
    title.trim() !== goal.title || targetMinutes !== goal.targetMinutes || dueDate !== (goal.dueDate ?? '');

  const handleSave = async () => {
    setSubmitting(true);
    try {
      await updateGoal({ id: goal.id, title, targetMinutes, dueDate: dueDate || null });
      toast.success('Goal updated.');
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div>
        <label htmlFor={`${id}-title`} className={dialog.label}>
          Title
        </label>
        <input
          id={`${id}-title`}
          type="text"
          value={title}
          disabled={submitting}
          onChange={(e) => setTitle(e.target.value)}
          className={dialog.field}
        />
      </div>

      <div>
        <label htmlFor={`${id}-hours`} className={dialog.label}>
          Estimate (hours)
        </label>
        <input
          id={`${id}-hours`}
          type="number"
          min="0.5"
          step="0.5"
          value={targetHours}
          disabled={submitting || Boolean(goal.outcome)}
          onChange={(e) => setTargetHours(Number(e.target.value))}
          className={dialog.field}
        />
        <p className={dialog.hint}>
          {goal.outcome
            ? 'This goal is closed: reopen it from its project to change the estimate.'
            : `Done so far: ${(goal.completedMinutes / 60).toFixed(1)} h. Progress follows the new estimate.`}
        </p>
      </div>

      <div>
        <label htmlFor={`${id}-due`} className={dialog.label}>
          Due date (optional)
        </label>
        <input
          id={`${id}-due`}
          type="date"
          value={dueDate}
          disabled={submitting}
          onChange={(e) => setDueDate(e.target.value)}
          className={dialog.field}
        />
        <p className={dialog.hint}>Clear it to remove the deadline. A new date cannot be in the past.</p>
      </div>

      <div className={dialog.actions}>
        <button className={dialog.btn} onClick={onClose}>
          Cancel
        </button>
        <button
          className={`${dialog.btn} ${dialog.primary}`}
          disabled={!title.trim() || targetMinutes <= 0 || !changed || submitting}
          onClick={() => void handleSave()}
        >
          Save
        </button>
      </div>
    </>
  );
};

const EditGoalPopup = ({ isOpen, onClose }: EditGoalPopupProps) => {
  const { projects } = useProjects();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selectId = useId();

  useEffect(() => {
    if (!isOpen) setSelectedId(null);
  }, [isOpen]);

  // Goals are listed with their project: two projects can have a goal with the same title.
  const options = useMemo(
    () => projects.flatMap((project) => (project.goals ?? []).map((goal) => ({ goal, project }))),
    [projects]
  );
  const selected = options.find(({ goal }) => goal.id === selectedId) ?? options[0] ?? null;

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <div className={dialog.overlay} />
      <div className={dialog.wrap}>
        <AnchoredPanel className={dialog.panel}>
          <DialogHeader icon={faFlagCheckered} title="Edit Goal" />

          {selected ? (
            <>
              <div>
                <label htmlFor={selectId} className={dialog.label}>
                  Goal
                </label>
                <select
                  id={selectId}
                  value={selected.goal.id}
                  onChange={(e) => setSelectedId(Number(e.target.value))}
                  className={dialog.field}
                >
                  {options.map(({ goal, project }) => (
                    <option key={goal.id} value={goal.id}>
                      {`${project.name} - ${goal.title}`}
                    </option>
                  ))}
                </select>
              </div>

              <EditGoalForm key={selected.goal.id} goal={selected.goal} onClose={onClose} />
            </>
          ) : (
            <>
              <p className={dialog.text}>There are no goals to edit yet.</p>
              <div className={dialog.actions}>
                <button className={dialog.btn} onClick={onClose}>
                  Close
                </button>
              </div>
            </>
          )}
        </AnchoredPanel>
      </div>
    </Dialog>
  );
};

export default EditGoalPopup;
