import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { invoke } from '@tauri-apps/api/core';
import { useFocusReport } from './useFocusReport';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
// Stable identity, like the real context: a new array every render would reload forever.
const data = vi.hoisted(() => ({ pomodoros: [] }));
vi.mock('@/shared/context/AppDataContext', () => ({ useAppData: () => data }));

describe('useFocusReport', () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset();
  });

  it('asks for the period and returns the report', async () => {
    vi.mocked(invoke).mockResolvedValue({ totalMinutes: 90 });

    const { result } = renderHook(() => useFocusReport('2026-12-06', '2026-12-12'));

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(invoke).toHaveBeenCalledWith('get_focus_report', { from: '2026-12-06', to: '2026-12-12' });
    expect(result.current.report).toEqual({ totalMinutes: 90 });
    expect(result.current.error).toBeNull();
  });

  it('keeps the last report while another period loads', async () => {
    vi.mocked(invoke).mockResolvedValue({ totalMinutes: 90 });
    const { result, rerender } = renderHook(({ from }) => useFocusReport(from, '2026-12-12'), {
      initialProps: { from: '2026-12-06' },
    });
    await waitFor(() => expect(result.current.loading).toBe(false));

    rerender({ from: '2026-11-13' });

    expect(result.current.loading).toBe(true);
    expect(result.current.report).not.toBeNull();
    await waitFor(() => expect(result.current.loading).toBe(false));
  });

  it('reports the backend error and stops loading', async () => {
    vi.mocked(invoke).mockRejectedValue({ kind: 'validation', message: 'A report covers at most 31 days.' });

    const { result } = renderHook(() => useFocusReport('2026-10-01', '2026-12-12'));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe('A report covers at most 31 days.');
  });
});
