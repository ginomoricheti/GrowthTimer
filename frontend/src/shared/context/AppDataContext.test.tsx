import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { invoke } from '@tauri-apps/api/core';
import { AppDataProvider, useAppData, useGoals } from './AppDataContext';
import type { GoalGet, ProjectGet } from '@/shared/types';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));

const goal: GoalGet = {
  id: 7,
  title: 'Learn Java',
  targetMinutes: 600,
  completedMinutes: 0,
  isCompleted: false,
  createdAt: '',
  updatedAt: '',
};
const project = (id: number, goals: GoalGet[] = []): ProjectGet => ({
  id,
  name: `Project ${id}`,
  idCategory: 1,
  categoryName: 'Studies',
  archived: false,
  goals,
  totalTimeMinutes: 0,
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <AppDataProvider>{children}</AppDataProvider>
);

const callsTo = (command: string) =>
  vi.mocked(invoke).mock.calls.filter(([name]) => name === command);

const baseFixtures: Record<string, unknown> = {
  get_categories: [{ id: 1, name: 'Personal', color: '#fff', totalTimeMinutes: 0 }],
  get_intelligences: { intelligences: [], categoryDefaults: [] },
  get_projects: [project(1, [goal])],
  get_tasks: [{ id: 1, name: 'Read', totalTimeMinutes: 0 }],
  get_pomodoros: [],
  get_summary_report: { byProject: [], byCategory: [], byTask: [] },
  get_open_thoughts: [],
  get_intentions: [],
};

/** Answers each command with `fixtures[command]`; a `rejectWith` entry makes it throw instead. */
const answerWith = (fixtures: Record<string, unknown>, rejectWith: Record<string, unknown> = {}) =>
  vi.mocked(invoke).mockImplementation(async (command: string) => {
    if (command in rejectWith) throw rejectWith[command];
    return fixtures[command];
  });

describe('AppDataProvider', () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset();
  });
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('loads every dataset once, in a single round, and stops loading', async () => {
    answerWith(baseFixtures);

    const { result } = renderHook(() => useAppData(), { wrapper });
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.categories).toHaveLength(1);
    expect(result.current.projects).toHaveLength(1);
    expect(result.current.tasks).toHaveLength(1);
    expect(result.current.error).toBeNull();
    expect(vi.mocked(invoke)).toHaveBeenCalledTimes(8);
  });

  it('asks the backend only for the current year of sessions', async () => {
    answerWith(baseFixtures);

    const { result } = renderHook(() => useAppData(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(callsTo('get_pomodoros')).toEqual([['get_pomodoros', { year: new Date().getFullYear() }]]);
  });

  it('exposes a load failure as an error and keeps the app usable', async () => {
    answerWith(baseFixtures, { get_projects: { kind: 'database', message: 'disk I/O error' } });

    const { result } = renderHook(() => useAppData(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toBe('disk I/O error');
    expect(result.current.projects).toEqual([]);
  });

  it('keeps the previous data when a later reload fails, then recovers', async () => {
    answerWith(baseFixtures);
    const { result } = renderHook(() => useAppData(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    answerWith(baseFixtures, { get_tasks: 'backend is gone' });
    await act(() => result.current.refresh());
    expect(result.current.error).toBe('backend is gone');
    expect(result.current.projects).toHaveLength(1);

    answerWith(baseFixtures);
    await act(() => result.current.refresh());
    expect(result.current.error).toBeNull();
  });

  it('runs a mutation with its arguments, reloads and returns the result', async () => {
    answerWith({ ...baseFixtures, create_goal: goal });
    const { result } = renderHook(() => useAppData(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    vi.mocked(invoke).mockClear();

    let created: GoalGet | undefined;
    await act(async () => {
      created = await result.current.createGoal({ title: 'Learn Java', idProject: 1, targetMinutes: 600 });
    });

    expect(created).toEqual(goal);
    expect(callsTo('create_goal')).toEqual([
      ['create_goal', { goal: { title: 'Learn Java', idProject: 1, targetMinutes: 600 } }],
    ]);
    expect(callsTo('get_projects')).toHaveLength(1); // reloaded afterwards
  });

  it('rejects with the backend error and does not reload when a mutation fails', async () => {
    const backendError = { kind: 'validation', message: 'Goal title cannot be empty.' };
    answerWith(baseFixtures, { create_goal: backendError });
    const { result } = renderHook(() => useAppData(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    vi.mocked(invoke).mockClear();

    let caught: unknown;
    await act(async () => {
      try {
        await result.current.createGoal({ title: '', idProject: 1, targetMinutes: 60 });
      } catch (error) {
        caught = error;
      }
    });

    expect(caught).toEqual(backendError);
    expect(callsTo('get_projects')).toHaveLength(0);
  });

  it('ignores a slow response that a newer reload has already superseded', async () => {
    let releaseSlow: (projects: ProjectGet[]) => void = () => {};
    let projectCalls = 0;
    vi.mocked(invoke).mockImplementation(async (command: string) => {
      if (command === 'get_projects') {
        projectCalls += 1;
        if (projectCalls === 1) {
          return new Promise<ProjectGet[]>(resolve => {
            releaseSlow = resolve;
          });
        }
        return [project(2)];
      }
      return baseFixtures[command];
    });

    const { result } = renderHook(() => useAppData(), { wrapper }); // first (slow) load
    await act(() => result.current.refresh()); // second load answers right away
    await waitFor(() => expect(result.current.projects.map(p => p.id)).toEqual([2]));

    await act(async () => releaseSlow([project(1)])); // the stale answer arrives last

    expect(result.current.projects.map(p => p.id)).toEqual([2]);
  });

  it('useGoals flattens the goals of every project', async () => {
    answerWith({
      ...baseFixtures,
      get_projects: [project(1, [goal]), project(2), project(3, [{ ...goal, id: 8 }])],
    });

    const { result } = renderHook(() => useGoals(), { wrapper });
    await waitFor(() => expect(result.current.goals).toHaveLength(2));

    expect(result.current.goals.map(g => g.id)).toEqual([7, 8]);
  });

  describe('reloading only what a change can affect', () => {
    const loadedProvider = async () => {
      answerWith({ ...baseFixtures, create_goal: goal, create_task: { id: 2, name: 'Write', totalTimeMinutes: 0 }, create_pomodoro: null, create_thought: { id: 5, text: 'x', date: '' }, set_thought_status: null, create_intention: { id: 9, text: 'x', day: '2026-12-12' }, set_intention_status: null, carry_over_intention: null });
      const hook = renderHook(() => useAppData(), { wrapper });
      await waitFor(() => expect(hook.result.current.loading).toBe(false));
      vi.mocked(invoke).mockClear();
      return hook;
    };
    const reloaded = () =>
      vi.mocked(invoke).mock.calls.map(([name]) => name).filter((name) => String(name).startsWith('get_')).sort();

    it('a new goal reloads the projects and nothing else', async () => {
      const { result } = await loadedProvider();

      await act(() => result.current.createGoal({ title: 'x', idProject: 1, targetMinutes: 60 }));

      expect(reloaded()).toEqual(['get_projects']);
    });

    it('a new task reloads the tasks and nothing else', async () => {
      const { result } = await loadedProvider();

      await act(() => result.current.createTask({ name: 'Write' }));

      expect(reloaded()).toEqual(['get_tasks']);
    });

    it('a saved session reloads everything, since it moves every total', async () => {
      const { result } = await loadedProvider();

      await act(() => result.current.addPomodoro({ minutes: 30, idProject: 1, idTask: 1 }));

      expect(reloaded()).toEqual(['get_categories', 'get_pomodoros', 'get_projects', 'get_summary_report', 'get_tasks']);
    });

    it('a parked thought reloads the thoughts and nothing else', async () => {
      const { result } = await loadedProvider();

      await act(() => result.current.createThought('look up X'));

      expect(reloaded()).toEqual(['get_open_thoughts']);
      expect(callsTo('create_thought')).toEqual([['create_thought', { text: 'look up X' }]]);
    });

    it('resolving a thought sends its new status and reloads the thoughts', async () => {
      const { result } = await loadedProvider();

      await act(() => result.current.setThoughtStatus(5, 'dropped'));

      expect(callsTo('set_thought_status')).toEqual([['set_thought_status', { thoughtId: 5, status: 'dropped' }]]);
      expect(reloaded()).toEqual(['get_open_thoughts']);
    });

    it('a new intention reloads the intentions and nothing else', async () => {
      const { result } = await loadedProvider();

      await act(() => result.current.createIntention('finish the report'));

      expect(callsTo('create_intention')).toEqual([['create_intention', { text: 'finish the report' }]]);
      expect(reloaded()).toEqual(['get_intentions']);
    });

    it('deciding about an intention sends the decision and reloads only the intentions', async () => {
      const { result } = await loadedProvider();

      await act(() => result.current.setIntentionStatus(9, 'dropped'));
      await act(() => result.current.carryOverIntention(9));

      expect(callsTo('set_intention_status')).toEqual([['set_intention_status', { intentionId: 9, status: 'dropped' }]]);
      expect(callsTo('carry_over_intention')).toEqual([['carry_over_intention', { intentionId: 9 }]]);
      expect(reloaded()).toEqual(['get_intentions', 'get_intentions']);
    });

    it('a restore reloads everything, the parked thoughts included', async () => {
      const { result } = await loadedProvider();

      await act(() => result.current.restoreDatabase());

      expect(reloaded()).toContain('get_open_thoughts');
      expect(reloaded()).toHaveLength(7); // all but the fixed catalogue
    });

    it('keeps the datasets that were not reloaded', async () => {
      const { result } = await loadedProvider();

      await act(() => result.current.createTask({ name: 'Write' }));

      expect(result.current.projects).toHaveLength(1);
      expect(result.current.categories).toHaveLength(1);
    });

    it('a failure in one dataset does not discard the others that loaded', async () => {
      answerWith(
        { ...baseFixtures, get_tasks: [{ id: 1, name: 'Read', totalTimeMinutes: 0 }] },
        { get_tasks: 'tasks are gone' }
      );

      const { result } = renderHook(() => useAppData(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      expect(result.current.error).toBe('tasks are gone');
      expect(result.current.projects).toHaveLength(1);
      expect(result.current.categories).toHaveLength(1);
    });

    it('keeps an earlier failure visible until that dataset loads again', async () => {
      answerWith(baseFixtures, { get_tasks: 'tasks are gone' });
      const { result } = renderHook(() => useAppData(), { wrapper });
      await waitFor(() => expect(result.current.error).toBe('tasks are gone'));

      await act(() => result.current.refresh(['projects'])); // a different dataset recovering
      expect(result.current.error).toBe('tasks are gone');

      answerWith(baseFixtures);
      await act(() => result.current.refresh(['tasks']));
      expect(result.current.error).toBeNull();
    });
  });

  it('says it is refreshing while a reload runs, but not during the first load', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    vi.mocked(invoke).mockImplementation(async (command: string) => {
      if (command === 'get_summary_report') await gate;
      return baseFixtures[command];
    });

    const { result } = renderHook(() => useAppData(), { wrapper });
    await waitFor(() => expect(result.current.refreshing).toBe(true));
    expect(result.current.loading).toBe(true);

    await act(async () => release());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.refreshing).toBe(false);
  });

  it('warns about a command that takes longer than the interactivity budget', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const now = vi.spyOn(performance, 'now');
    let tick = 0;
    now.mockImplementation(() => (tick += 500)); // every command "takes" 500ms
    answerWith(baseFixtures);

    const { result } = renderHook(() => useAppData(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('get_projects took'));
    now.mockRestore();
    warn.mockRestore();
  });
});
