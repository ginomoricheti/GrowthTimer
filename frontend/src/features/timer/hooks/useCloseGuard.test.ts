import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import useCloseGuard from './useCloseGuard';

vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: vi.fn() }));

type CloseHandler = (event: { preventDefault: () => void }) => void;

const unlisten = vi.fn();
let handler: CloseHandler;
const onCloseRequested = vi.fn(async (h: CloseHandler) => {
  handler = h;
  return unlisten;
});

const requestClose = () => {
  const event = { preventDefault: vi.fn() };
  handler(event);
  return event;
};

describe('useCloseGuard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCurrentWindow).mockReturnValue({ onCloseRequested } as never);
  });

  it('blocks the close and reports it while there is something to protect', () => {
    const onBlocked = vi.fn();
    renderHook(() => useCloseGuard(true, onBlocked));

    const event = requestClose();

    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    expect(onBlocked).toHaveBeenCalledTimes(1);
  });

  it('lets the window close when there is nothing to protect', () => {
    const onBlocked = vi.fn();
    renderHook(() => useCloseGuard(false, onBlocked));

    const event = requestClose();

    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(onBlocked).not.toHaveBeenCalled();
  });

  it('follows the latest value without registering again', () => {
    const onBlocked = vi.fn();
    const { rerender } = renderHook(({ guard }) => useCloseGuard(guard, onBlocked), {
      initialProps: { guard: false },
    });

    rerender({ guard: true });
    const event = requestClose();

    expect(onCloseRequested).toHaveBeenCalledTimes(1);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
  });

  it('stops listening on unmount', async () => {
    const { unmount } = renderHook(() => useCloseGuard(true, vi.fn()));
    await Promise.resolve(); // let the registration promise settle

    unmount();

    expect(unlisten).toHaveBeenCalledTimes(1);
  });

  it('does nothing outside Tauri', () => {
    vi.mocked(getCurrentWindow).mockImplementation(() => {
      throw new Error('no window');
    });

    expect(() => renderHook(() => useCloseGuard(true, vi.fn()))).not.toThrow();
  });
});
