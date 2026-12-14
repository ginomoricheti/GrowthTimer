/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import type {
  CategoryGet,
  GoalGet,
  GoalOutcome,
  GoalPost,
  GoalPut,
  IntelligenceCatalog,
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
  IntentionGet,
  IntentionStatus,
  ThoughtGet,
  ThoughtStatus,
} from '@/shared/types';
import { getErrorMessage } from '@/shared/utils/errors';

type AppData = {
  categories: CategoryGet[];
  /** Gardner's intelligences and each category's default weights. Fixed data: loaded once. */
  catalog: IntelligenceCatalog;
  projects: ProjectGet[];
  tasks: TaskGet[];
  pomodoros: PomodoroRecordGet[];
  summary: ReportGet;
  /** Parked thoughts still open. */
  thoughts: ThoughtGet[];
  /** Daily intentions still open, the oldest day first. */
  intentions: IntentionGet[];
};

type DataKey = keyof AppData;
const ALL_KEYS: readonly DataKey[] = ['categories', 'catalog', 'projects', 'tasks', 'pomodoros', 'summary', 'thoughts', 'intentions'];

/** A command that takes longer than this makes the interface feel slow (Doherty threshold). */
const SLOW_IPC_MS = 400;

/** `invoke` that warns when the backend takes longer than the interactivity budget. */
const call = async <T,>(command: string, args?: Record<string, unknown>): Promise<T> => {
  const started = performance.now();
  try {
    return await (args === undefined ? invoke<T>(command) : invoke<T>(command, args));
  } finally {
    const elapsed = performance.now() - started;
    if (elapsed > SLOW_IPC_MS) {
      console.warn(`[ipc] ${command} took ${Math.round(elapsed)}ms (budget ${SLOW_IPC_MS}ms)`);
    }
  }
};

// One query per dataset, so each can be reloaded on its own.
const loaders: { [K in DataKey]: () => Promise<AppData[K]> } = {
  categories: () => call<CategoryGet[]>('get_categories'),
  catalog: () => call<IntelligenceCatalog>('get_intelligences'),
  projects: () => call<ProjectGet[]>('get_projects'),
  tasks: () => call<TaskGet[]>('get_tasks'),
  // Only this year's sessions: the heatmap and today's total need no more.
  pomodoros: () => call<PomodoroRecordGet[]>('get_pomodoros', { year: new Date().getFullYear() }),
  summary: () => call<ReportGet>('get_summary_report'),
  thoughts: () => call<ThoughtGet[]>('get_open_thoughts'),
  intentions: () => call<IntentionGet[]>('get_intentions'),
};

/**
 * What each mutation can change, so that only that is reloaded: renaming a
 * goal does not need the tasks, creating a task does not need the projects.
 * A session moves the totals of everything.
 */
const AFFECTS = {
  project: ['projects', 'pomodoros', 'summary'],
  goal: ['projects'],
  goalDelete: ['projects', 'pomodoros'],
  task: ['tasks'],
  thought: ['thoughts'],
  intention: ['intentions'],
  // The catalogue never changes, so it is not part of any reload.
  everything: ['categories', 'projects', 'tasks', 'pomodoros', 'summary'],
  // Saving a session only links thoughts to it, and the open ones stay open; a restore replaces them.
  restore: ['categories', 'projects', 'tasks', 'pomodoros', 'summary', 'thoughts', 'intentions'],
} as const satisfies Record<string, readonly DataKey[]>;

const emptyData: AppData = {
  categories: [],
  catalog: { intelligences: [], categoryDefaults: [] },
  projects: [],
  tasks: [],
  pomodoros: [],
  summary: { byProject: [], byCategory: [], byTask: [] },
  thoughts: [],
  intentions: [],
};

type AppDataContextType = AppData & {
  /** True until the first load finishes. */
  loading: boolean;
  /** True while data is being reloaded after the first load. */
  refreshing: boolean;
  /** Message of a failed load, or null. The previous data stays visible. */
  error: string | null;
  /** Reloads everything, or only the given datasets. */
  refresh: (only?: readonly DataKey[]) => Promise<void>;
  // Mutations reject with the backend error (see getErrorMessage); the data is
  // reloaded after each successful one.
  createProject: (project: ProjectPost) => Promise<ProjectGet>;
  updateProject: (project: ProjectPut) => Promise<void>;
  setProjectArchived: (projectId: number, archived: boolean) => Promise<void>;
  deleteProject: (projectId: number) => Promise<void>;
  createGoal: (goal: GoalPost) => Promise<GoalGet>;
  updateGoal: (goal: GoalPut) => Promise<void>;
  closeGoal: (goalId: number, outcome: GoalOutcome) => Promise<void>;
  reopenGoal: (goalId: number) => Promise<void>;
  deleteGoal: (goalId: number) => Promise<void>;
  createTask: (task: TaskPost) => Promise<TaskGet>;
  addPomodoro: (pomodoro: PomodoroRecordPost) => Promise<void>;
  updatePomodoro: (pomodoro: PomodoroRecordPut) => Promise<void>;
  deletePomodoro: (pomodoroId: number) => Promise<void>;
  createThought: (text: string) => Promise<ThoughtGet>;
  setThoughtStatus: (thoughtId: number, status: ThoughtStatus) => Promise<void>;
  createIntention: (text: string) => Promise<IntentionGet>;
  setIntentionStatus: (intentionId: number, status: IntentionStatus) => Promise<void>;
  /** Keeps an open intention: it is now for today. */
  carryOverIntention: (intentionId: number) => Promise<void>;
  /** Asks for a backup file and replaces all data with it; null if the user cancelled. */
  restoreDatabase: () => Promise<RestoreOutcome | null>;
};

const AppDataContext = createContext<AppDataContextType | undefined>(undefined);

/** The one place that loads and owns the app's data. */
export const AppDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<AppData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<DataKey, string>>>({});
  // Per dataset, so a newer answer is never overwritten by an older one that arrives late.
  const latestRequest = useRef<Record<DataKey, number>>({ categories: 0, catalog: 0, projects: 0, tasks: 0, pomodoros: 0, summary: 0, thoughts: 0, intentions: 0 });
  const attempted = useRef(new Set<DataKey>());
  const inFlight = useRef(0);

  const refresh = useCallback(async (only: readonly DataKey[] = ALL_KEYS) => {
    inFlight.current += 1;
    setRefreshing(true);
    const requests = only.map((key) => ++latestRequest.current[key]);

    // Each dataset is its own query, run together; one failing does not discard the others.
    const results = await Promise.allSettled(only.map((key) => loaders[key]()));

    const loaded: Partial<AppData> = {};
    const failures: Partial<Record<DataKey, string | null>> = {};
    only.forEach((key, index) => {
      if (requests[index] !== latestRequest.current[key]) return; // a newer load superseded this one
      const result = results[index];
      attempted.current.add(key);
      if (result.status === 'fulfilled') {
        (loaded as Record<DataKey, unknown>)[key] = result.value;
        failures[key] = null;
      } else {
        failures[key] = getErrorMessage(result.reason);
      }
    });

    if (Object.keys(loaded).length > 0) setData((current) => ({ ...current, ...loaded }));
    setErrors((current) => {
      const next = { ...current };
      for (const [key, message] of Object.entries(failures) as [DataKey, string | null][]) {
        if (message === null) delete next[key];
        else next[key] = message;
      }
      return next;
    });
    if (attempted.current.size === ALL_KEYS.length) setLoading(false);

    inFlight.current -= 1;
    if (inFlight.current === 0) setRefreshing(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const error = Object.values(errors)[0] ?? null;

  const mutate = useCallback(
    async <T,>(command: string, args: Record<string, unknown>, affects: readonly DataKey[]): Promise<T> => {
      const result = await call<T>(command, args);
      await refresh(affects);
      return result;
    },
    [refresh]
  );

  const value = useMemo<AppDataContextType>(
    () => ({
      ...data,
      loading,
      refreshing,
      error,
      refresh,
      createProject: (project) => mutate<ProjectGet>('create_project', { project }, AFFECTS.project),
      updateProject: (project) => mutate<void>('update_project', { project }, AFFECTS.project),
      setProjectArchived: (projectId, archived) =>
        mutate<void>('set_project_archived', { projectId, archived }, AFFECTS.project),
      deleteProject: (projectId) => mutate<void>('delete_project', { projectId }, AFFECTS.everything),
      createGoal: (goal) => mutate<GoalGet>('create_goal', { goal }, AFFECTS.goal),
      updateGoal: (goal) => mutate<void>('update_goal', { goal }, AFFECTS.goal),
      closeGoal: (goalId, outcome) => mutate<void>('close_goal', { goalId, outcome }, AFFECTS.goal),
      reopenGoal: (goalId) => mutate<void>('reopen_goal', { goalId }, AFFECTS.goal),
      deleteGoal: (goalId) => mutate<void>('delete_goal', { goalId }, AFFECTS.goalDelete),
      createTask: (task) => mutate<TaskGet>('create_task', { task }, AFFECTS.task),
      addPomodoro: (pomodoro) => mutate<void>('create_pomodoro', { pomodoro }, AFFECTS.everything),
      updatePomodoro: (pomodoro) => mutate<void>('update_pomodoro', { pomodoro }, AFFECTS.everything),
      deletePomodoro: (pomodoroId) => mutate<void>('delete_pomodoro', { pomodoroId }, AFFECTS.everything),
      createThought: (text) => mutate<ThoughtGet>('create_thought', { text }, AFFECTS.thought),
      setThoughtStatus: (thoughtId, status) =>
        mutate<void>('set_thought_status', { thoughtId, status }, AFFECTS.thought),
      createIntention: (text) => mutate<IntentionGet>('create_intention', { text }, AFFECTS.intention),
      setIntentionStatus: (intentionId, status) =>
        mutate<void>('set_intention_status', { intentionId, status }, AFFECTS.intention),
      carryOverIntention: (intentionId) => mutate<void>('carry_over_intention', { intentionId }, AFFECTS.intention),
      restoreDatabase: () => mutate<RestoreOutcome | null>('restore_database', {}, AFFECTS.restore),
    }),
    [data, loading, refreshing, error, refresh, mutate]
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
  const { projects, createGoal, updateGoal, closeGoal, reopenGoal, deleteGoal } = useAppData();
  const goals = useMemo(() => projects.flatMap(project => project.goals ?? []), [projects]);
  return { goals, createGoal, updateGoal, closeGoal, reopenGoal, deleteGoal };
};

export const useIntelligenceCatalog = () => {
  const { catalog } = useAppData();
  return catalog;
};

export const useCategories = () => ({ categories: useAppData().categories });

export const useTasks = () => {
  const { tasks, createTask } = useAppData();
  return { tasks, createTask };
};

export const usePomodoros = () => {
  const { pomodoros, loading, addPomodoro, updatePomodoro, deletePomodoro } = useAppData();
  return { pomodoros, loading, addPomodoro, updatePomodoro, deletePomodoro };
};

export const useThoughts = () => {
  const { thoughts, createThought, setThoughtStatus } = useAppData();
  return { thoughts, createThought, setThoughtStatus };
};

export const useIntentions = () => {
  const { intentions, createIntention, setIntentionStatus, carryOverIntention } = useAppData();
  return { intentions, createIntention, setIntentionStatus, carryOverIntention };
};

export const useReports = () => {
  const { summary, loading, refreshing } = useAppData();
  return { summary, loading, refreshing };
};
