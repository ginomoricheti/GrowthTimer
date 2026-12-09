import { useEffect, useId, useMemo, useState } from 'react';
import { Dialog } from '@headlessui/react';
import { toast } from 'react-toastify';
import { getErrorMessage } from '@/shared/utils/errors';
import { useGoals, useProjects } from '@/shared/context/AppDataContext';
import type { GoalGet } from '@/shared/types';
import AnchoredPanel from '@/shared/ui/AnchoredPanel';

type EditGoalPopupProps = { isOpen: boolean; onClose: () => void };

/** The fields of one goal. Keyed by goal, so switching starts from that goal's values. */
const EditGoalForm = ({ goal, onClose }: { goal: GoalGet; onClose: () => void }) => {
  const { updateGoal } = useGoals();
  const id = useId();
  const [title, setTitle] = useState(goal.title);
  const [targetHours, setTargetHours] = useState(goal.targetMinutes / 60);
  const [submitting, setSubmitting] = useState(false);

  const targetMinutes = Math.round(targetHours * 60);
  const changed = title.trim() !== goal.title || targetMinutes !== goal.targetMinutes;

  const handleSave = async () => {
    setSubmitting(true);
    try {
      await updateGoal({ id: goal.id, title, targetMinutes });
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
        <label htmlFor={`${id}-title`} className="block mb-1 text-sm font-medium text-white">
          Title
        </label>
        <input
          id={`${id}-title`}
          type="text"
          value={title}
          disabled={submitting}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded p-2 bg-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-gray-300"
        />
      </div>

      <div>
        <label htmlFor={`${id}-hours`} className="block mb-1 text-sm font-medium text-white">
          Target (hours)
        </label>
        <input
          id={`${id}-hours`}
          type="number"
          min="0.5"
          step="0.5"
          value={targetHours}
          disabled={submitting}
          onChange={(e) => setTargetHours(Number(e.target.value))}
          className="w-full rounded p-2 bg-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-gray-300"
        />
        <p className="mt-1 text-xs text-gray-400">
          Done so far: {(goal.completedMinutes / 60).toFixed(1)} h. Progress follows the new target.
        </p>
      </div>

      <div className="flex justify-end gap-4 mt-4">
        <button className="px-4 py-2 bg-gray-600 rounded text-white hover:bg-gray-500" onClick={onClose}>
          Cancel
        </button>
        <button
          className="px-4 py-2 bg-white rounded text-gray-900 font-medium cursor-pointer hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-white"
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
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="fixed inset-0 flex items-center justify-center p-4">
        <AnchoredPanel className="relative bg-[#2e2e2e] text-white p-6 rounded-2xl shadow-lg w-full max-w-md space-y-6">
          <Dialog.Title className="text-xl font-semibold">Edit Goal</Dialog.Title>

          {selected ? (
            <>
              <div>
                <label htmlFor={selectId} className="block mb-1 text-sm font-medium text-white">
                  Goal
                </label>
                <select
                  id={selectId}
                  value={selected.goal.id}
                  onChange={(e) => setSelectedId(Number(e.target.value))}
                  className="w-full rounded p-2 bg-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-gray-300"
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
              <p className="text-sm text-gray-300">There are no goals to edit yet.</p>
              <div className="flex justify-end">
                <button className="px-4 py-2 bg-gray-600 rounded text-white hover:bg-gray-500" onClick={onClose}>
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
