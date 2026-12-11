import { Dialog } from '@headlessui/react';
import AnchoredPanel from '@/shared/ui/AnchoredPanel';
import { safeParseDate } from '@/shared/utils/date';
import dialog from '@/shared/ui/dialog.module.css';
import { formatDay, formatDuration } from '../HeatMap/format';
import useTaskNotes from './useTaskNotes';

type TaskTimelineProps = {
  taskId: number;
  taskName: string;
  onClose: () => void;
};

/** How a task progressed: the notes of its sessions, oldest first. */
const TaskTimeline = ({ taskId, taskName, onClose }: TaskTimelineProps) => {
  const { notes, loading, error } = useTaskNotes(taskId);

  return (
    <Dialog open onClose={onClose} className="relative z-[10001]">
      <div className={dialog.overlay} aria-hidden="true" />
      <div className={dialog.wrap}>
        <AnchoredPanel className={`${dialog.panel} ${dialog.scroll}`}>
          <div className="mb-4 flex items-center justify-between gap-4">
            <Dialog.Title className={dialog.title}>Notes: {taskName}</Dialog.Title>
            <button type="button" onClick={onClose} aria-label="Close" className={`${dialog.btn} ${dialog.ghost}`}>
              ×
            </button>
          </div>

          {loading ? (
            <p role="status" className="text-(color:--text-muted)">Loading notes…</p>
          ) : error ? (
            <p role="alert" className="text-(color:--danger)">{error}</p>
          ) : notes.length === 0 ? (
            <p className="text-(color:--text-muted)">
              No notes for this task yet. Write one when you end a session and it will show up here.
            </p>
          ) : (
            <ol className="space-y-3" aria-label={`Notes of ${taskName}, oldest first`}>
              {notes.map((entry) => (
                <li key={entry.id} className="border-l-2 border-(color:--border) pl-3">
                  <p className="text-xs text-(color:--text-muted)">
                    {formatDay(entry.date.slice(0, 10))} · {safeParseDate(entry.date).toLocaleTimeString()} ·{' '}
                    {formatDuration(entry.minutes)} · {entry.project}
                  </p>
                  <p className="break-words">{entry.note}</p>
                </li>
              ))}
            </ol>
          )}
        </AnchoredPanel>
      </div>
    </Dialog>
  );
};

export default TaskTimeline;
