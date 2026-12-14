import { useEffect, useId, useMemo, useState } from 'react';
import { Dialog } from '@headlessui/react';
import { faFlagCheckered } from '@fortawesome/free-solid-svg-icons';
import DialogHeader from '@/shared/ui/DialogHeader';
import { toast } from 'react-toastify';
import { useGoals, useProjects } from '@/shared/context/AppDataContext';
import { getErrorMessage } from '@/shared/utils/errors';
import { estimateHint, outcomeStats } from '@/shared/utils/goalOutcomes';
import { toLocalDateStr } from '@/shared/utils/date';
import AnchoredPanel from '@/shared/ui/AnchoredPanel';
import dialog from '@/shared/ui/dialog.module.css';

type CreateGoalPopupProps = {
  isOpen: boolean;
  onClose: () => void;
};

const CreateGoalPopup = ({ isOpen, onClose }: CreateGoalPopupProps) => {
  const { createGoal } = useGoals();
  const id = useId();
  const { activeProjects: projects, projects: allProjects } = useProjects();
  const [title, setTitle] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [targetHours, setTargetHours] = useState<number>(0);
  const [dueDate, setDueDate] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Reset fields on open/close popup
  useEffect(() => {
    if (!isOpen) {
      setTitle('');
      setTargetHours(0);
      setDueDate('');
      setSelectedProjectId(projects.length > 0 ? projects[0].id : null);
    }
  }, [isOpen, projects]);

  useEffect(() => {
    if (projects.length > 0 && selectedProjectId === null) {
      setSelectedProjectId(projects[0].id);
    }
  }, [projects, selectedProjectId]);

  // What the goals closed so far say about estimating, to estimate this one better.
  const stats = useMemo(() => outcomeStats(allProjects), [allProjects]);
  const hint = estimateHint(stats, projects.find((p) => p.id === selectedProjectId)?.idCategory);

  const handleConfirm = async () => {
    if (!selectedProjectId || targetHours <= 0 || !title.trim()) return;

    setSubmitting(true);
    try {
      await createGoal({
        title,
        idProject: selectedProjectId,
        targetMinutes: Math.round(targetHours * 60),
        dueDate: dueDate || undefined,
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
          <DialogHeader icon={faFlagCheckered} title="Create Goal" />

          {/* Title */}
          <div>
            <label htmlFor={`${id}-title`} className={dialog.label}>Title</label>
            <input
              id={`${id}-title`}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={dialog.field}
            />
          </div>

          {/* Project */}
          <div>
            <label htmlFor={`${id}-project`} className={dialog.label}>Project</label>
            <select
              id={`${id}-project`}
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
            <label htmlFor={`${id}-hours`} className={dialog.label}>Estimate (hours)</label>
            <input
              id={`${id}-hours`}
              type="number"
              value={targetHours}
              onChange={(e) => setTargetHours(Number(e.target.value))}
              className={dialog.field}
              min={0}
              step={0.1}
            />
            {hint && <p className={dialog.hint}>{hint}</p>}
          </div>

          {/* Due date */}
          <div>
            <label htmlFor={`${id}-due`} className={dialog.label}>Due date (optional)</label>
            <input
              id={`${id}-due`}
              type="date"
              value={dueDate}
              min={toLocalDateStr(new Date())}
              onChange={(e) => setDueDate(e.target.value)}
              className={dialog.field}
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
