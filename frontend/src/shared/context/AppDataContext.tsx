/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import type {
  CategoryGet,
  GoalGet,
  GoalPost,
  GoalPut,
  PomodoroRecordGet,
  PomodoroRecordPost,
  PomodoroRecordPut,
  RestoreOutcome,
  ProjectGet,
  ProjectPost,
  ProjectPut,
  ReportGet,
  TaskPost,
  TaskGet,
} from '@/shared/types';
import { getErrorMessage } from '@/shared/utils/errors';

type AppData = {
  categories: CategoryGet[];
  projects: ProjectGet[];
  tasks: TaskGet[];
  pomodoros: PomodoroRecordGet[];
  summary: ReportGet;
};

const emptyData: AppData = {
  categories: [],
  projects: [],
  tasks: [],
  pomodoros: [],
  summary: { byProject: [], byCategory: [], byTask: [] },
};

type AppDataContextType = AppData & {
  /** True until the first load finishes. */
  loading: boolean;
  /** Message of the last failed load, or null. The previous data stays visible. */
  error: string | null;
  refresh: () => Promise<void>;
  // Mutations reject with the backend error (see getErrorMessage); the data is
  // reloaded after each successful one.
  createProject: (project: ProjectPost) => Promise<ProjectGet>;
  updateProject: (project: ProjectPut) => Promise<void>;
  setProjectArchived: (projectId: number, archived: boolean) => Promise<void>;
  deleteProject: (projectId: number) => Promise<void>;
  createGoal: (goal: GoalPost) => Promise<GoalGet>;
  updateGoal: (goal: GoalPut) => Promise<void>;
  deleteGoal: (goalId: number) => Promise<void>;
  createTask: (task: TaskPost) => Promise<TaskGet>;
  addPomodoro: (pomodoro: PomodoroRecordPost) => Promise<void>;
  updatePomodoro: (pomodoro: PomodoroRecordPut) => Promise<void>;
  deletePomodoro: (pomodoroId: number) => Promise<void>;
  /** Asks for a backup file and replaces all data with it; null if the user cancelled. */
  restoreDatabase: () => Promise<RestoreOutcome | null>;
};

const AppDataContext = createContext<AppDataContextType | undefined>(undefined);

/** The one place that loads and owns the app's data. */
export const AppDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<AppData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const latestRequest = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const [categories, projects, tasks, pomodoros, summary] = await Promise.all([
        invoke<CategoryGet[]>('get_categories'),
        invoke<ProjectGet[]>('get_projects'),
        invoke<TaskGet[]>('get_tasks'),
        // Only this year's sessions: the heatmap and today's total need no more.
        invoke<PomodoroRecordGet[]>('get_pomodoros', { year: new Date().getFullYear() }),
        invoke<ReportGet>('get_summary_report'),
      ]);
      if (request !== latestRequest.current) return; // a newer load superseded this one
      setData({ categories, projects, tasks, pomodoros, summary });
      setError(null);
    } catch (e) {
      if (request !== latestRequest.current) return;
      setError(getErrorMessage(e));
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const mutate = useCallback(
    async <T,>(command: string, args: Record<string, unknown>): Promise<T> => {
      const result = await invoke<T>(command, args);
      await refresh();
      return result;
    },
    [refresh]
  );

  const value = useMemo<AppDataContextType>(
    () => ({
      ...data,
      loading,
      error,
      refresh,
      createProject: (project) => mutate<ProjectGet>('create_project', { project }),
      updateProject: (project) => mutate<void>('update_project', { project }),
      setProjectArchived: (projectId, archived) => mutate<void>('set_project_archived', { projectId, archived }),
      deleteProject: (projectId) => mutate<void>('delete_project', { projectId }),
      createGoal: (goal) => mutate<GoalGet>('create_goal', { goal }),
      updateGoal: (goal) => mutate<void>('update_goal', { goal }),
      deleteGoal: (goalId) => mutate<void>('delete_goal', { goalId }),
      createTask: (task) => mutate<TaskGet>('create_task', { task }),
      addPomodoro: (pomodoro) => mutate<void>('create_pomodoro', { pomodoro }),
      updatePomodoro: (pomodoro) => mutate<void>('update_pomodoro', { pomodoro }),
      deletePomodoro: (pomodoroId) => mutate<void>('delete_pomodoro', { pomodoroId }),
      restoreDatabase: () => mutate<RestoreOutcome | null>('restore_database', {}),
    }),
    [data, loading, error, refresh, mutate]
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
};

export const useAppData = (): AppDataContextType => {
  const context = useContext(AppDataContext);
  if (!context) {
    throw new Error('useAppData must be used within an AppDataProvider');
  }
  return context;
};

export const useProjects = () => {
  const { projects, createProject, updateProject, setProjectArchived, deleteProject } = useAppData();
  // Archived projects stay in `projects` (their history, and the edit and delete
  // lists need them) but are not offered when logging new work.
  const activeProjects = useMemo(() => projects.filter(project => !project.archived), [projects]);
  return { projects, activeProjects, createProject, updateProject, setProjectArchived, deleteProject };
};

export const useGoals = () => {
  const { projects, createGoal, updateGoal, deleteGoal } = useAppData();
  const goals = useMemo(() => projects.flatMap(project => project.goals ?? []), [projects]);
  return { goals, createGoal, updateGoal, deleteGoal };
};

export const useCategories = () => ({ categories: useAppData().categories });

export const useTasks = () => {
  const { tasks, createTask } = useAppData();
  return { tasks, createTask };
};

export const usePomodoros = () => {
  const { pomodoros, addPomodoro, updatePomodoro, deletePomodoro } = useAppData();
  return { pomodoros, addPomodoro, updatePomodoro, deletePomodoro };
};

export const useReports = () => ({ summary: useAppData().summary });
