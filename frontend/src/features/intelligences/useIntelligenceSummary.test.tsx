import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { invoke } from '@tauri-apps/api/core';
import { useIntelligenceSummary } from './useIntelligenceSummary';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
// Stable identities, like the real context: a new array every render would reload forever.
const data = vi.hoisted(() => ({ pomodoros: [], projects: [] }));
vi.mock('@/shared/context/AppDataContext', () => ({ useAppData: () => data }));

const row = (minutes: number) => [{ id: 1, key: 'linguistic', name: 'Linguistic', color: '#000', minutes }];

describe('useIntelligenceSummary', () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset();
  });

  it('asks for all time and for the period, and exposes both', async () => {
    vi.mocked(invoke).mockImplementation(async (_cmd, args) => ((args as { since: string | null }).since ? row(10) : row(100)));

    const { result } = renderHook(() => useIntelligenceSummary('2026-11-10'));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(invoke).toHaveBeenCalledWith('get_intelligence_summary', { since: null });
    expect(invoke).toHaveBeenCalledWith('get_intelligence_summary', { since: '2026-11-10' });
    expect(result.current.total[0].minutes).toBe(100);
    expect(result.current.recent[0].minutes).toBe(10);
    expect(result.current.error).toBeNull();
  });

  it('reports the backend error and stops loading', async () => {
    vi.mocked(invoke).mockRejectedValue({ kind: 'database', message: 'disk full' });

    const { result } = renderHook(() => useIntelligenceSummary('2026-11-10'));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBeTruthy();
  });
});
