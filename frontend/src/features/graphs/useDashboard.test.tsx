import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { invoke } from '@tauri-apps/api/core';
import { useDashboard } from './useDashboard';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
// Stable identities, like the real context: a new array every render would reload forever.
const data = vi.hoisted(() => ({ pomodoros: [], projects: [] }));
vi.mock('@/shared/context/AppDataContext', () => ({ useAppData: () => data }));

const range = { from: '2026-12-01', to: '2026-12-09' };
const before = { from: '2026-11-01', to: '2026-11-09' };
const empty = { byProject: [], byCategory: [], byTask: [] };

const answer = (command: string, args: { from: string | null }) => {
  if (command === 'get_summary_report') return empty;
  if (command === 'get_activity') return [{ date: args.from ?? '', idProject: 1, minutes: args.from === range.from ? 60 : 30, sessions: 1 }];
  return [];
};

describe('useDashboard', () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset();
    vi.mocked(invoke).mockImplementation(async (command, args) => answer(command, args as { from: string | null }));
  });

  it('asks for every dataset with the period', async () => {
    const { result } = renderHook(() => useDashboard(range, null));

    await waitFor(() => expect(result.current.loading).toBe(false));
    for (const command of ['get_summary_report', 'get_intelligence_summary', 'get_intelligence_summary_by_project', 'get_activity', 'get_estimate_accuracy', 'get_time_of_day']) {
      expect(invoke).toHaveBeenCalledWith(command, { from: '2026-12-01', to: '2026-12-09' });
    }
    expect(result.current.current?.activity[0].minutes).toBe(60);
    expect(result.current.previous).toBeNull();
  });

  it('also loads the previous period when there is one', async () => {
    const { result } = renderHook(() => useDashboard(range, before));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(invoke).toHaveBeenCalledWith('get_activity', { from: '2026-11-01', to: '2026-11-09' });
    expect(result.current.previous?.activity[0].minutes).toBe(30);
  });

  it('asks for all time with open ends', async () => {
    const open = { from: null, to: null };
    const { result } = renderHook(() => useDashboard(open, null));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(invoke).toHaveBeenCalledWith('get_activity', { from: null, to: null });
  });

  it('keeps the last numbers while a new period loads', async () => {
    const { result, rerender } = renderHook(({ r }) => useDashboard(r, null), { initialProps: { r: range } });
    await waitFor(() => expect(result.current.loading).toBe(false));

    rerender({ r: { from: '2026-10-01', to: '2026-10-31' } });
    expect(result.current.loading).toBe(true);
    expect(result.current.current).not.toBeNull();
    await waitFor(() => expect(result.current.loading).toBe(false));
  });

  it('reports the backend error and stops loading', async () => {
    vi.mocked(invoke).mockRejectedValue({ kind: 'database', message: 'disk full' });

    const { result } = renderHook(() => useDashboard(range, null));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBeTruthy();
  });
});
