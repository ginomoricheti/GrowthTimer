import { useState } from 'react';
import { toast } from 'react-toastify';
import { usePomodoros } from '@/shared/context/AppDataContext';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import { getErrorMessage } from '@/shared/utils/errors';
import type { DayEntry } from './aggregate';
import { formatDuration } from './format';
import SessionEditor from './SessionEditor';
import { staggerStyle } from '@/shared/ui/stagger';

/** One session of a day, with the actions to fix or remove it. */
const SessionRow = ({ entry, index = 0 }: { entry: DayEntry; index?: number }) => {
  const { deletePomodoro } = usePomodoros();
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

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
      className="stagger-item snap-start scroll-mt-16 flex items-center justify-between gap-2 border-b border-[#333] py-1.5 text-sm"
      style={staggerStyle(index)}
    >
      <span>
        {entry.taskName ?? '—'}
        <span className="ml-2.5 text-xs text-[#888]">{time}</span>
      </span>
      <span className="flex items-center gap-2">
        <span className="text-[#888]">{formatDuration(entry.minutes)}</span>
        <button
          type="button"
          className="rounded bg-transparent! px-1.5 py-0.5 text-xs text-[#aaa]! hover:bg-[#444]! hover:text-white!"
          aria-label={`Edit session: ${description}`}
          onClick={() => setEditing(true)}
        >
          Edit
        </button>
        <button
          type="button"
          className="rounded bg-transparent! px-1.5 py-0.5 text-xs text-red-400! hover:bg-[#444]! hover:text-red-300!"
          aria-label={`Delete session: ${description}`}
          onClick={() => setConfirmingDelete(true)}
        >
          Delete
        </button>
      </span>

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
