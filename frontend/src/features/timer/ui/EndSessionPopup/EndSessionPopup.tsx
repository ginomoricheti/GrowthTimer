import { useEffect, useState } from 'react';
import { Dialog } from '@headlessui/react';
import { ProjectGet, GoalGet, TaskGet, MAX_NOTE_LENGTH } from '@/shared/types';
import SelectorCreatable, { type OptionType } from '../Selector/SelectorCreatable';
import { toast } from 'react-toastify';
import { useProjects, useTasks } from '@/shared/context/AppDataContext';
import { getErrorMessage } from '@/shared/utils/errors';
import AnchoredPanel from '@/shared/ui/AnchoredPanel';
import dialog from '@/shared/ui/dialog.module.css';
import { formatDuration } from '@/shared/utils/duration';
import ThoughtReview from '../../../thoughts/ui/ThoughtReview/ThoughtReview';

export type EndSessionData = {
  project: ProjectGet;
  /** A session does not have to count towards a goal. */
  goal: GoalGet | null;
  task: number;
  /** What got done; empty when the user left it blank. */
  note: string;
};

type EndSessionPopupProps = {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (data: EndSessionData) => void | Promise<void>;
  /** What the block took, to set beside the estimate. */
  workedMinutes?: number;
  /** What the user expected it to take, when they said. */
  estimatedMinutes?: number;
};

const projectOption = (project: ProjectGet): OptionType => ({
  value: project.id,
  label: project.name,
  color: project.color ?? undefined,
});
const goalOption = (goal: GoalGet): OptionType => ({ value: goal.id, label: goal.title });
const taskOption = (task: TaskGet): OptionType => ({ value: task.id, label: task.name, color: task.color });

const EndSessionPopup = ({ isOpen, onClose, onConfirm, workedMinutes, estimatedMinutes }: EndSessionPopupProps) => {
  const [selectedProject, setSelectedProject] = useState<ProjectGet | null>(null);
  const [selectedGoal, setSelectedGoal] = useState<GoalGet | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<number>(0);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { activeProjects: projects } = useProjects();
  const { tasks, createTask } = useTasks();

  useEffect(() => {
    if (!isOpen) {
      setSelectedProject(null);
      setSelectedGoal(null);
      setSelectedTaskId(0);
      setNote('');
    }
  }, [isOpen]);

  const currentProject = projects.find(p => p.id === selectedProject?.id);
  // A closed goal takes no more time: its result is what it was measured on.
  const openGoals = (currentProject?.goals ?? []).filter(goal => !goal.outcome);

  // The selector reports a typed, not-yet-existing task as (placeholder id, label).
  const handleTaskChange = async (id: number, createdLabel?: string) => {
    if (createdLabel === undefined) {
      setSelectedTaskId(id);
      return;
    }

    try {
      const task = await createTask({ name: createdLabel });
      setSelectedTaskId(task.id);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const canConfirm = Boolean(selectedProject && selectedTaskId && !submitting);

  const handleConfirm = async () => {
    if (!(selectedProject && selectedTaskId)) return;

    setSubmitting(true);
    try {
      await onConfirm({
        project: selectedProject,
        goal: selectedGoal,
        task: selectedTaskId,
        note: note.trim(),
      });
      onClose();
    } catch (error) {
      // Stay open so the user can retry without choosing everything again.
      toast.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <div className={dialog.overlay} />
      <div className={dialog.wrap}>
        <AnchoredPanel className={dialog.panel}>
          <Dialog.Title className={dialog.title}>End session</Dialog.Title>

          {estimatedMinutes !== undefined && workedMinutes !== undefined && (
            <p className={dialog.text}>
              You expected {formatDuration(estimatedMinutes)} and worked {formatDuration(workedMinutes)}.
            </p>
          )}

          <SelectorCreatable
            label="Projects"
            items={projects}
            mapItem={projectOption}
            valueId={selectedProject?.id}
            onChange={(id) => {
              const project = projects.find(p => p.id === id) || null;
              setSelectedProject(project);
              setSelectedGoal(null);
            }}
            creatable={false}
          />

          <SelectorCreatable
            label="Goal (optional)"
            items={openGoals}
            valueId={selectedGoal?.id || 0}
            mapItem={goalOption}
            onChange={(goalId) => {
              const goal = openGoals.find(g => g.id === goalId) || null;
              setSelectedGoal(goal);
            }}
            creatable={false}
          />

          <SelectorCreatable
            label="Task"
            items={tasks}
            mapItem={taskOption}
            valueId={selectedTaskId}
            onChange={handleTaskChange}
          />

          <div>
            <label htmlFor="session-note" className="mb-1 block text-sm font-medium">
              What did you get done? (optional)
            </label>
            <input
              id="session-note"
              type="text"
              className={dialog.field}
              value={note}
              maxLength={MAX_NOTE_LENGTH}
              disabled={submitting}
              onChange={(event) => setNote(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && canConfirm) void handleConfirm();
              }}
            />
          </div>

          <ThoughtReview />

          <div className={dialog.actions}>
            <button
              className={dialog.btn}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              className={`${dialog.btn} ${dialog.primary}`}
              disabled={!canConfirm}
              onClick={() => void handleConfirm()}
            >
              {submitting ? 'Saving…' : 'Confirm'}
            </button>
          </div>
        </AnchoredPanel>
      </div>
    </Dialog>
  );
};

export default EndSessionPopup;
