import { useId, useState } from 'react';
import { toast } from 'react-toastify';
import { usePomodoros, useProjects, useTasks } from '@/shared/context/AppDataContext';
import { getErrorMessage } from '@/shared/utils/errors';
import { MAX_NOTE_LENGTH } from '@/shared/types';
import type { DayEntry } from './aggregate';
import dialog from '@/shared/ui/dialog.module.css';

const MAX_SESSION_MINUTES = 24 * 60;
const NO_GOAL = 0;

type SessionEditorProps = {
  entry: DayEntry;
  onDone: () => void;
};

/** Fixes a wrongly logged session: minutes, project, task and goal (not the date). */
const SessionEditor = ({ entry, onDone }: SessionEditorProps) => {
  const { projects } = useProjects();
  const { tasks } = useTasks();
  const { updatePomodoro } = usePomodoros();
  const id = useId();

  const [minutes, setMinutes] = useState(entry.minutes);
  const [projectId, setProjectId] = useState(entry.projectId);
  const [taskId, setTaskId] = useState(entry.taskId);
  const [goalId, setGoalId] = useState(entry.goalId ?? NO_GOAL);
  const [note, setNote] = useState(entry.note ?? '');
  const [submitting, setSubmitting] = useState(false);

  // An archived project is still offered when the session already belongs to it.
  const projectOptions = projects.filter((project) => !project.archived || project.id === entry.projectId);
  const goalOptions = projects.find((project) => project.id === projectId)?.goals ?? [];

  const validMinutes = Number.isInteger(minutes) && minutes > 0 && minutes <= MAX_SESSION_MINUTES;
  const changed =
    minutes !== entry.minutes ||
    projectId !== entry.projectId ||
    taskId !== entry.taskId ||
    goalId !== (entry.goalId ?? NO_GOAL) ||
    note.trim() !== (entry.note ?? '');

  const changeProject = (newProjectId: number) => {
    setProjectId(newProjectId);
    // A goal counts the sessions of its own project only.
    const goals = projects.find((project) => project.id === newProjectId)?.goals ?? [];
    if (!goals.some((goal) => goal.id === goalId)) setGoalId(NO_GOAL);
  };

  const handleSave = async () => {
    setSubmitting(true);
    try {
      await updatePomodoro({
        id: entry.id,
        minutes,
        idProject: projectId,
        idTask: taskId,
        idGoal: goalId === NO_GOAL ? undefined : goalId,
        note: note.trim() || undefined,
      });
      toast.success('Session updated.');
      onDone();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      className="rounded-lg border border-(color:--border) bg-(--bg) p-3"
      aria-label="Edit session"
      onSubmit={(event) => {
        event.preventDefault();
        if (validMinutes && changed && !submitting) void handleSave();
      }}
    >
      <div className="grid grid-cols-2 gap-3">
      <div>
        <label htmlFor={`${id}-minutes`} className="mb-1 block text-xs text-(color:--text-muted)">
          Minutes
        </label>
        <input
          id={`${id}-minutes`}
          type="number"
          min={1}
          max={MAX_SESSION_MINUTES}
          value={minutes}
          disabled={submitting}
          onChange={(e) => setMinutes(Number(e.target.value))}
          className={dialog.field}
        />
      </div>

      <div>
        <label htmlFor={`${id}-project`} className="mb-1 block text-xs text-(color:--text-muted)">
          Project
        </label>
        <select
          id={`${id}-project`}
          value={projectId}
          disabled={submitting}
          onChange={(e) => changeProject(Number(e.target.value))}
          className={dialog.field}
        >
          {projectOptions.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={`${id}-task`} className="mb-1 block text-xs text-(color:--text-muted)">
          Task
        </label>
        <select
          id={`${id}-task`}
          value={taskId}
          disabled={submitting}
          onChange={(e) => setTaskId(Number(e.target.value))}
          className={dialog.field}
        >
          {tasks.map((task) => (
            <option key={task.id} value={task.id}>
              {task.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={`${id}-goal`} className="mb-1 block text-xs text-(color:--text-muted)">
          Goal
        </label>
        <select
          id={`${id}-goal`}
          value={goalId}
          disabled={submitting}
          onChange={(e) => setGoalId(Number(e.target.value))}
          className={dialog.field}
        >
          <option value={NO_GOAL}>No goal</option>
          {goalOptions.map((goal) => (
            <option key={goal.id} value={goal.id}>
              {goal.title}
            </option>
          ))}
        </select>
      </div>

      </div>

      <div className="mt-3">
        <label htmlFor={`${id}-note`} className="mb-1 block text-xs text-(color:--text-muted)">
          Note (optional)
        </label>
        <input
          id={`${id}-note`}
          type="text"
          maxLength={MAX_NOTE_LENGTH}
          value={note}
          disabled={submitting}
          onChange={(e) => setNote(e.target.value)}
          className={dialog.field}
        />
      </div>

      <div className="mt-3 flex justify-end gap-2">
        <button type="button" className={`${dialog.btn} ${dialog.sm}`} onClick={onDone}>
          Cancel
        </button>
        <button
          type="submit"
          className={`${dialog.btn} ${dialog.sm} ${dialog.primary}`}
          disabled={!validMinutes || !changed || submitting}
        >
          Save
        </button>
      </div>
    </form>
  );
};

export default SessionEditor;
