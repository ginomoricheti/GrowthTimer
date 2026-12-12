import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { invoke } from '@tauri-apps/api/core';
import { toast } from 'react-toastify';
import useGlobalShortcut from './useGlobalShortcut';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('react-toastify', () => ({ toast: { error: vi.fn() } }));

describe('useGlobalShortcut', () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset().mockResolvedValue(undefined);
    vi.mocked(toast.error).mockClear();
  });

  it('does nothing while there is no shortcut and there never was one', () => {
    renderHook(() => useGlobalShortcut(''));

    expect(invoke).not.toHaveBeenCalled();
  });

  it('registers the shortcut it is given', () => {
    renderHook(() => useGlobalShortcut('Ctrl+Alt+P'));

    expect(invoke).toHaveBeenCalledWith('set_global_shortcut', { accelerator: 'Ctrl+Alt+P' });
  });

  it('changes it and removes it when the setting changes', () => {
    const { rerender } = renderHook(({ shortcut }) => useGlobalShortcut(shortcut), {
      initialProps: { shortcut: 'Ctrl+Alt+P' },
    });

    rerender({ shortcut: 'Ctrl+Alt+K' });
    rerender({ shortcut: '' });

    expect(vi.mocked(invoke).mock.calls.map(([, args]) => args)).toEqual([
      { accelerator: 'Ctrl+Alt+P' },
      { accelerator: 'Ctrl+Alt+K' },
      { accelerator: null },
    ]);
  });

  it('tells the user when another app owns the combination', async () => {
    vi.mocked(invoke).mockRejectedValue({
      kind: 'validation',
      message: 'Another app is already using that combination. Choose a different one.',
    });

    renderHook(() => useGlobalShortcut('Ctrl+Alt+P'));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'The shortcut Ctrl+Alt+P could not be set: Another app is already using that combination. Choose a different one.',
        { toastId: 'global_shortcut' }
      )
    );
  });

  it('does not break where there is no backend to answer', () => {
    vi.mocked(invoke).mockReturnValue(undefined as never);

    expect(() => renderHook(() => useGlobalShortcut('Ctrl+Alt+P'))).not.toThrow();
  });
});
