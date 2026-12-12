import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import MiniTimer from './MiniTimer';
import type { TimerState } from '@/shared/miniTimer';

const bus = vi.hoisted(() => ({
  handlers: new Map<string, (event: { payload: unknown }) => void>(),
  emitted: [] as [string, unknown][],
}));
const invoke = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const startDragging = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async (name: string, handler: (event: { payload: unknown }) => void) => {
    bus.handlers.set(name, handler);
    return () => bus.handlers.delete(name);
  }),
  emit: vi.fn(async (name: string, payload?: unknown) => {
    bus.emitted.push([name, payload]);
  }),
}));
vi.mock('@tauri-apps/api/core', () => ({ invoke }));
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => ({ startDragging }) }));

const NOW = 1_000_000;
const send = async (state: Partial<TimerState>) => {
  await act(async () => {
    bus.handlers.get('timer-state')!({
      payload: { status: 'paused', isBreak: false, wrapUp: false, overtime: false, endsAt: 0, remainingMs: 1_500_000, ...state },
    });
  });
};
const mount = async () => {
  render(<MiniTimer />);
  await act(async () => {});
};

describe('MiniTimer', () => {
  beforeEach(() => {
    bus.handlers.clear();
    bus.emitted.length = 0;
    invoke.mockClear();
    startDragging.mockClear();
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
    delete document.documentElement.dataset.timer;
  });

  it('tells the main window it is ready, so it can be told the current state', async () => {
    await mount();
    expect(bus.emitted).toContainEqual(['mini-ready', undefined]);
  });

  it('shows the time left of a running phase and counts down on its own', async () => {
    await mount();
    await send({ status: 'running', endsAt: NOW + 1_500_000 });
    expect(screen.getByText('25:00')).toBeInTheDocument();
    expect(document.documentElement.dataset.timer).toBe('work');

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByText('24:58')).toBeInTheDocument();
  });

  it('offers reset only while paused', async () => {
    await mount();
    await send({ status: 'running', endsAt: NOW + 60_000 });
    expect(screen.queryByLabelText('Reset timer')).not.toBeInTheDocument();

    await send({ status: 'paused', remainingMs: 60_000 });
    expect(screen.getByLabelText('Reset timer')).toBeInTheDocument();
    expect(document.documentElement.dataset.timer).toBe('paused');
  });

  it('sends play/pause and reset to the main window', async () => {
    await mount();
    await send({ status: 'running', endsAt: NOW + 60_000 });
    fireEvent.click(screen.getByLabelText('Pause timer'));
    expect(bus.emitted).toContainEqual(['timer-command', 'toggle']);

    await send({ status: 'paused', remainingMs: 60_000 });
    fireEvent.click(screen.getByLabelText('Start timer'));
    fireEvent.click(screen.getByLabelText('Reset timer'));
    expect(bus.emitted.filter(([name]) => name === 'timer-command').map(([, payload]) => payload)).toEqual([
      'toggle',
      'toggle',
      'reset',
    ]);
  });

  it('brings the main window back', async () => {
    await mount();
    fireEvent.click(screen.getByLabelText('Open Growth Timer'));
    expect(invoke).toHaveBeenCalledWith('restore_main_window');
  });
  describe('the clock', () => {
    const press = (x: number, y: number) =>
      fireEvent.mouseDown(screen.getByText('25:00'), { button: 0, clientX: x, clientY: y });
    const running = async () => {
      await mount();
      await send({ status: 'running', endsAt: NOW + 1_500_000 });
    };

    it('brings the main window back when clicked', async () => {
      await running();
      press(50, 30);
      fireEvent.mouseUp(window, { clientX: 50, clientY: 30 });
      expect(invoke).toHaveBeenCalledWith('restore_main_window');
      expect(startDragging).not.toHaveBeenCalled();
    });

    it('still counts a small wobble as a click', async () => {
      await running();
      press(50, 30);
      fireEvent.mouseMove(window, { clientX: 52, clientY: 31 });
      fireEvent.mouseUp(window, { clientX: 52, clientY: 31 });
      expect(invoke).toHaveBeenCalledWith('restore_main_window');
    });

    it('drags the window instead when the pointer moves away, and does not restore', async () => {
      await running();
      press(50, 30);
      fireEvent.mouseMove(window, { clientX: 80, clientY: 30 });
      fireEvent.mouseUp(window, { clientX: 80, clientY: 30 });
      expect(startDragging).toHaveBeenCalledTimes(1);
      expect(invoke).not.toHaveBeenCalled();
    });

    it('leaves the buttons alone: pressing one neither drags nor restores', async () => {
      await running();
      fireEvent.mouseDown(screen.getByLabelText('Pause timer'), { button: 0, clientX: 150, clientY: 30 });
      fireEvent.mouseMove(window, { clientX: 190, clientY: 30 });
      fireEvent.mouseUp(window, { clientX: 190, clientY: 30 });
      expect(startDragging).not.toHaveBeenCalled();
      expect(invoke).not.toHaveBeenCalled();
    });
  });
});
