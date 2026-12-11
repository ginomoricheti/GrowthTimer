import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import type { TaskNote } from '@/shared/types';
import { getErrorMessage } from '@/shared/utils/errors';

type State = { notes: TaskNote[]; loading: boolean; error: string | null };

/** The notes of a task's sessions, oldest first, as the backend lists them (all years). */
const useTaskNotes = (taskId: number): State => {
  const [state, setState] = useState<State>({ notes: [], loading: true, error: null });

  useEffect(() => {
    let current = true;
    setState({ notes: [], loading: true, error: null });

    invoke<TaskNote[]>('get_task_notes', { taskId })
      .then((notes) => current && setState({ notes, loading: false, error: null }))
      .catch((error) => current && setState({ notes: [], loading: false, error: getErrorMessage(error) }));

    return () => {
      current = false;
    };
  }, [taskId]);

  return state;
};

export default useTaskNotes;
