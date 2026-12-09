import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { invoke } from '@tauri-apps/api/core';
import { useIntelligenceSummary } from './useIntelligenceSummary';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
// Stable identities, like the real context: a new array every render would reload forever.
const data = vi.hoisted(() => ({ pomodoros: [], projects: [] }));
vi.mock('@/shared/context/AppDataContext', () => ({ useAppData: () => data }));

describe('useIntelligenceSummary', () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset();
  });

  it('asks for the totals and the per-project split for the same period', async () => {
    vi.mocked(invoke).mockImplementation(async (command) =>
      command === 'get_intelligence_summary'
        ? [{ id: 1, key: 'linguistic', name: 'Linguistic', color: '#000', minutes: 100 }]
        : [{ idProject: 7, idIntelligence: 1, minutes: 100 }]
    );

    const { result } = renderHook(() => useIntelligenceSummary('2026-11-10'));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(invoke).toHaveBeenCalledWith('get_intelligence_summary', { since: '2026-11-10' });
    expect(invoke).toHaveBeenCalledWith('get_intelligence_summary_by_project', { since: '2026-11-10' });
    expect(result.current.total[0].minutes).toBe(100);
    expect(result.current.byProject[0].idProject).toBe(7);
    expect(result.current.error).toBeNull();
  });

  it('asks for all time with a null date', async () => {
    vi.mocked(invoke).mockResolvedValue([]);

    const { result } = renderHook(() => useIntelligenceSummary(null));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(invoke).toHaveBeenCalledWith('get_intelligence_summary', { since: null });
  });

  it('reports the backend error and stops loading', async () => {
    vi.mocked(invoke).mockRejectedValue({ kind: 'database', message: 'disk full' });

    const { result } = renderHook(() => useIntelligenceSummary(null));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBeTruthy();
  });
});
