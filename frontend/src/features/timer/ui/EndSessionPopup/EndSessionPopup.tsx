import { useEffect, useState } from 'react';
import { Dialog } from '@headlessui/react';
import { ProjectGet, GoalGet, TaskGet } from '@/shared/types';
import SelectorCreatable, { type OptionType } from '../Selector/SelectorCreatable';
import { toast } from 'react-toastify';
import { useProjects, useTasks } from '@/shared/context/AppDataContext';
import { getErrorMessage } from '@/shared/utils/errors';
import AnchoredPanel from '@/shared/ui/AnchoredPanel';

export type EndSessionData = {
  project: ProjectGet;
  /** A session does not have to count towards a goal. */
  goal: GoalGet | null;
  task: number;
};

type EndSessionPopupProps = {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (data: EndSessionData) => void | Promise<void>;
};

const projectOption = (project: ProjectGet): OptionType => ({
  value: project.id,
  label: project.name,
  color: project.color ?? undefined,
});
const goalOption = (goal: GoalGet): OptionType => ({ value: goal.id, label: goal.title });
const taskOption = (task: TaskGet): OptionType => ({ value: task.id, label: task.name, color: task.color });

const EndSessionPopup = ({ isOpen, onClose, onConfirm }: EndSessionPopupProps) => {
  const [selectedProject, setSelectedProject] = useState<ProjectGet | null>(null);
  const [selectedGoal, setSelectedGoal] = useState<GoalGet | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const { activeProjects: projects } = useProjects();
  const { tasks, createTask } = useTasks();

  useEffect(() => {
    if (!isOpen) {
      setSelectedProject(null);
      setSelectedGoal(null);
      setSelectedTaskId(0);
    }
  }, [isOpen]);

  const currentProject = projects.find(p => p.id === selectedProject?.id);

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

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="fixed inset-0 flex items-center justify-center p-4">
        <AnchoredPanel className="relative bg-[#2e2e2e] text-white p-6 rounded-2xl shadow-lg w-full max-w-md space-y-6">
          <Dialog.Title className="text-xl font-semibold">End session</Dialog.Title>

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
            items={currentProject?.goals || []}
            valueId={selectedGoal?.id || 0}
            mapItem={goalOption}
            onChange={(goalId) => {
              const goal = currentProject?.goals?.find(g => g.id === goalId) || null;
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

          <div className="flex justify-end gap-4 mt-4">
            <button
              className="px-4 py-2 bg-gray-600 rounded text-white hover:border-2 hover:border-b-neutral-50 hover:bg-gray-500"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              className="px-4 py-2 bg-white rounded text-gray-900 font-medium hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={
                !selectedProject || !selectedTaskId || submitting
              }
              onClick={async () => {
                if (!(selectedProject && selectedTaskId)) return;

                setSubmitting(true);
                try {
                  await onConfirm({
                    project: selectedProject,
                    goal: selectedGoal,
                    task: selectedTaskId,
                  });
                  onClose();
                } catch (error) {
                  // Stay open so the user can retry without choosing everything again.
                  toast.error(getErrorMessage(error));
                } finally {
                  setSubmitting(false);
                }
              }}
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
