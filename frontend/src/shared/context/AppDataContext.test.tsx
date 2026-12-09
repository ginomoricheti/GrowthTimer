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
  get_projects: [project(1, [goal])],
  get_tasks: [{ id: 1, name: 'Read', totalTimeMinutes: 0 }],
  get_pomodoros: [],
  get_summary_report: { byProject: [], byCategory: [], byTask: [] },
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
    expect(vi.mocked(invoke)).toHaveBeenCalledTimes(5);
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
});
