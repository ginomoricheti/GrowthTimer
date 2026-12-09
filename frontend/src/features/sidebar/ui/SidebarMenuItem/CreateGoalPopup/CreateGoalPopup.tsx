import { useEffect, useState } from 'react';
import { Dialog } from '@headlessui/react';
import { toast } from 'react-toastify';
import { useGoals, useProjects } from '@/shared/context/AppDataContext';
import { getErrorMessage } from '@/shared/utils/errors';
import AnchoredPanel from '@/shared/ui/AnchoredPanel';
import dialog from '@/shared/ui/dialog.module.css';

type CreateGoalPopupProps = {
  isOpen: boolean;
  onClose: () => void;
};

const CreateGoalPopup = ({ isOpen, onClose }: CreateGoalPopupProps) => {
  const { createGoal } = useGoals();
  const { activeProjects: projects } = useProjects();
  const [title, setTitle] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [targetHours, setTargetHours] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);

  // Reset fields on open/close popup
  useEffect(() => {
    if (!isOpen) {
      setTitle('');
      setTargetHours(0);
      setSelectedProjectId(projects.length > 0 ? projects[0].id : null);
    }
  }, [isOpen, projects]);

  useEffect(() => {
    if (projects.length > 0 && selectedProjectId === null) {
      setSelectedProjectId(projects[0].id);
    }
  }, [projects, selectedProjectId]);

  const handleConfirm = async () => {
    if (!selectedProjectId || targetHours <= 0 || !title.trim()) return;

    setSubmitting(true);
    try {
      await createGoal({
        title,
        idProject: selectedProjectId,
        targetMinutes: Math.round(targetHours * 60),
      });
      onClose();
    } catch (error) {
      // Keep the dialog open so nothing the user typed is lost.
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
          <Dialog.Title className={dialog.title}>Create Goal</Dialog.Title>

          {/* Title */}
          <div>
            <label className={dialog.label}>Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={dialog.field}
            />
          </div>

          {/* Project */}
          <div>
            <label className={dialog.label}>Project</label>
            <select
              value={selectedProjectId ?? ''}
              onChange={(e) => setSelectedProjectId(Number(e.target.value))}
              disabled={projects.length === 0}
              className={dialog.field}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Target Hours */}
          <div>
            <label className={dialog.label}>Target Hours</label>
            <input
              type="number"
              value={targetHours}
              onChange={(e) => setTargetHours(Number(e.target.value))}
              className={dialog.field}
              min={0}
              step={0.1}
            />
          </div>

          {/* Buttons */}
          <div className={dialog.actions}>
            <button
              className={dialog.btn}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              className={`${dialog.btn} ${dialog.primary}`}
              disabled={!title.trim() || !selectedProjectId || targetHours <= 0 || submitting}
              onClick={handleConfirm}
            >
              Confirm
            </button>
          </div>
        </AnchoredPanel>
      </div>
    </Dialog>
  );
};

export default CreateGoalPopup;
