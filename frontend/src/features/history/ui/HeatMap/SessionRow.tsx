import { useState } from 'react';
import { toast } from 'react-toastify';
import { usePomodoros } from '@/shared/context/AppDataContext';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import { getErrorMessage } from '@/shared/utils/errors';
import type { DayEntry } from './aggregate';
import { formatDuration } from './format';
import SessionEditor from './SessionEditor';
import TaskTimeline from '../TaskTimeline/TaskTimeline';
import { staggerStyle } from '@/shared/ui/stagger';
import dialog from '@/shared/ui/dialog.module.css';

/** One session of a day, with the actions to fix or remove it. */
const SessionRow = ({ entry, index = 0 }: { entry: DayEntry; index?: number }) => {
  const { deletePomodoro } = usePomodoros();
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [showingTimeline, setShowingTimeline] = useState(false);

  const time = entry.at.toLocaleTimeString();
  const description = `${formatDuration(entry.minutes)} on ${entry.projectName} at ${time}`;

  const handleDelete = async () => {
    setConfirmingDelete(false);
    try {
      await deletePomodoro(entry.id);
      toast.success('Session deleted.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  if (editing) {
    return (
      <li className="py-1.5">
        <SessionEditor entry={entry} onDone={() => setEditing(false)} />
      </li>
    );
  }

  return (
    <li
      className="stagger-item snap-start scroll-mt-16 flex items-center justify-between gap-2 border-b border-(color:--border) py-1.5 text-sm"
      style={staggerStyle(index)}
    >
      <span className="min-w-0">
        {entry.taskName ?? '—'}
        <span className="ml-2.5 text-xs text-(color:--text-muted)">{time}</span>
        {entry.note && <span className="block break-words text-xs italic text-(color:--text-muted)">{entry.note}</span>}
      </span>
      <span className="flex items-center gap-2">
        <span className="text-(color:--text-muted)">
          {formatDuration(entry.minutes)}
          {entry.estimatedMinutes !== null && (
            <span className="ml-1.5 text-xs">(est. {formatDuration(entry.estimatedMinutes)})</span>
          )}
        </span>
        {entry.taskId > 0 && (
          <button
            type="button"
            className={`${dialog.btn} ${dialog.xs} ${dialog.ghost}`}
            aria-label={`Notes of the task ${entry.taskName ?? ''}`}
            onClick={() => setShowingTimeline(true)}
          >
            Notes
          </button>
        )}
        <button
          type="button"
          className={`${dialog.btn} ${dialog.xs} ${dialog.ghost}`}
          aria-label={`Edit session: ${description}`}
          onClick={() => setEditing(true)}
        >
          Edit
        </button>
        <button
          type="button"
          className={`${dialog.btn} ${dialog.xs} ${dialog.ghostDanger}`}
          aria-label={`Delete session: ${description}`}
          onClick={() => setConfirmingDelete(true)}
        >
          Delete
        </button>
      </span>

      {showingTimeline && (
        <TaskTimeline taskId={entry.taskId} taskName={entry.taskName ?? ''} onClose={() => setShowingTimeline(false)} />
      )}

      <ConfirmDialog
        isOpen={confirmingDelete}
        title="Delete this session?"
        message={`${description} will be removed from your history. This cannot be undone.`}
        onDismiss={() => setConfirmingDelete(false)}
        actions={[
          { label: 'Cancel', onClick: () => setConfirmingDelete(false) },
          { label: 'Delete session', tone: 'danger', onClick: () => void handleDelete() },
        ]}
      />
    </li>
  );
};

export default SessionRow;
