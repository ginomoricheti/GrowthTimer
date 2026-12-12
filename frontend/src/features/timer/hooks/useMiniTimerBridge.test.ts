import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import useMiniTimerBridge from './useMiniTimerBridge';

const bus = vi.hoisted(() => ({
  handlers: new Map<string, (event: { payload: unknown }) => void>(),
  emitted: [] as [string, unknown][],
  unlistened: [] as string[],
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async (name: string, handler: (event: { payload: unknown }) => void) => {
    bus.handlers.set(name, handler);
    return () => {
      bus.unlistened.push(name);
      bus.handlers.delete(name);
    };
  }),
  emit: vi.fn(async (name: string, payload?: unknown) => {
    bus.emitted.push([name, payload]);
  }),
}));

type Props = Parameters<typeof useMiniTimerBridge>[0];
const running: Omit<Props, 'onCommand'> = { status: 'running', isBreak: false, isWrapUp: false, isOvertime: false, phaseEndsAt: 5000, remainingMs: 0 };
const states = () => bus.emitted.filter(([name]) => name === 'timer-state').map(([, payload]) => payload);
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('useMiniTimerBridge', () => {
  beforeEach(() => {
    bus.handlers.clear();
    bus.emitted.length = 0;
    bus.unlistened.length = 0;
  });

  it('publishes the state once on mount', async () => {
    renderHook(() => useMiniTimerBridge({ ...running, onCommand: vi.fn() }));
    await flush();
    expect(states()).toEqual([{ status: 'running', isBreak: false, wrapUp: false, overtime: false, endsAt: 5000, remainingMs: 0 }]);
  });

  it('does not publish again when nothing changed', async () => {
    const { rerender } = renderHook(() => useMiniTimerBridge({ ...running, onCommand: vi.fn() }));
    rerender();
    rerender();
    await flush();
    expect(states()).toHaveLength(1);
  });

  it('publishes again when only the end of the phase moves (keep going)', async () => {
    const { rerender } = renderHook((props: Props) => useMiniTimerBridge(props), {
      initialProps: { ...running, isWrapUp: true, onCommand: vi.fn() },
    });
    rerender({ ...running, isWrapUp: true, phaseEndsAt: 65_000, onCommand: vi.fn() });
    await flush();
    expect(states()).toHaveLength(2);
    expect(states()[1]).toMatchObject({ wrapUp: true, endsAt: 65_000 });
  });

  it('answers a widget that loaded late with the latest state', async () => {
    const { rerender } = renderHook((props: Props) => useMiniTimerBridge(props), {
      initialProps: { ...running, onCommand: vi.fn() },
    });
    rerender({ ...running, status: 'paused', remainingMs: 42_000, onCommand: vi.fn() });
    await flush();
    bus.emitted.length = 0;

    bus.handlers.get('mini-ready')!({ payload: undefined });
    await flush();

    expect(states()).toEqual([{ status: 'paused', isBreak: false, wrapUp: false, overtime: false, endsAt: 5000, remainingMs: 42_000 }]);
  });

  it('hands the widget commands to the latest callback', async () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook((props: Props) => useMiniTimerBridge(props), {
      initialProps: { ...running, onCommand: first },
    });
    rerender({ ...running, onCommand: second });
    await flush();

    bus.handlers.get('timer-command')!({ payload: 'toggle' });
    bus.handlers.get('timer-command')!({ payload: 'reset' });

    expect(first).not.toHaveBeenCalled();
    expect(second.mock.calls).toEqual([['toggle'], ['reset']]);
  });

  it('stops listening on unmount', async () => {
    const { unmount } = renderHook(() => useMiniTimerBridge({ ...running, onCommand: vi.fn() }));
    await flush();
    unmount();
    await flush();
    expect(bus.unlistened.sort()).toEqual(['mini-ready', 'timer-command']);
  });
});
