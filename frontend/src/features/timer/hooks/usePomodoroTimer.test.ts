import { createElement, StrictMode, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { invoke } from '@tauri-apps/api/core';
import { toast } from 'react-toastify';
import usePomodoroTimer from './usePomodoroTimer';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@/assets/sounds/sound_6.mp3', () => ({ default: 'alarm.mp3' }));
vi.mock('react-toastify', () => ({ toast: { warning: vi.fn() } }));

const playAlarm = vi.fn();

class AudioStub {
  volume = 1;
  play() {
    playAlarm();
    return Promise.resolve();
  }
}

/** Advances the fake clock one second at a time so React flushes between ticks. */
const tick = (seconds: number) => {
  for (let i = 0; i < seconds; i++) {
    act(() => {
      vi.advanceTimersByTime(1000);
    });
  }
};

/** Moves the wall clock forward without running the timers in between, like a throttled window. */
const jumpClock = (seconds: number) => {
  act(() => {
    vi.setSystemTime(Date.now() + seconds * 1000);
    vi.advanceTimersByTime(250); // the next interval callback
  });
};

const setup = (workTime = 1, breakTime = 2) =>
  renderHook(() => usePomodoroTimer({ workTime, breakTime }));

describe('usePomodoroTimer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('Audio', AudioStub);
    vi.mocked(invoke).mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('starts idle with a full work interval', () => {
    const { result } = setup(25, 5);

    expect(result.current.timeLeft).toBe(25 * 60);
    expect(result.current.isActive).toBe(false);
    expect(result.current.status).toBe('idle');
    expect(result.current.isBreak).toBe(false);
    expect(result.current.workedSeconds).toBe(0);
  });

  it('counts down and accumulates worked time while active', () => {
    const { result } = setup();

    act(() => result.current.start());
    tick(3);

    expect(result.current.isActive).toBe(true);
    expect(result.current.timeLeft).toBe(57);
    expect(result.current.workedSeconds).toBe(3);
    expect(invoke).toHaveBeenCalledWith('prevent_sleep');
  });

  it('pauses: time stops moving and sleep is allowed again', () => {
    const { result } = setup();
    act(() => result.current.start());
    tick(5);

    act(() => result.current.stop());
    tick(10);

    expect(result.current.isActive).toBe(false);
    expect(result.current.status).toBe('paused');
    expect(result.current.timeLeft).toBe(55);
    expect(result.current.workedSeconds).toBe(5);
    expect(invoke).toHaveBeenCalledWith('allow_sleep');
  });

  it('warns when the sleep lock cannot be taken, but the timer still runs', async () => {
    vi.mocked(invoke).mockRejectedValueOnce({ kind: 'internal', message: 'power API unavailable' });
    const { result } = setup();

    await act(async () => result.current.start());
    tick(2);

    expect(toast.warning).toHaveBeenCalledWith(
      'The computer may go to sleep during the session: power API unavailable',
      { toastId: 'prevent_sleep' }
    );
    expect(result.current.isActive).toBe(true);
    expect(result.current.workedSeconds).toBe(2);
  });

  it('resumes from where it was paused', () => {
    const { result } = setup();
    act(() => result.current.start());
    tick(5);
    act(() => result.current.stop());
    tick(30); // time spent paused must not count

    act(() => result.current.start());
    tick(5);

    expect(result.current.timeLeft).toBe(50);
    expect(result.current.workedSeconds).toBe(10);
  });

  it('reset goes back to a full work interval with no worked time', () => {
    const { result } = setup();
    act(() => result.current.start());
    tick(5);

    act(() => result.current.reset());

    expect(result.current.isActive).toBe(false);
    expect(result.current.status).toBe('idle');
    expect(result.current.isBreak).toBe(false);
    expect(result.current.timeLeft).toBe(60);
    expect(result.current.workedSeconds).toBe(0);
  });

  it('switches from work to break exactly once when the work interval ends', () => {
    const { result } = setup(1, 2);
    act(() => result.current.start());

    tick(59);
    expect(result.current.isBreak).toBe(false);
    expect(result.current.timeLeft).toBe(1);

    tick(1);
    expect(result.current.isBreak).toBe(true);
    expect(result.current.timeLeft).toBe(120);
    expect(playAlarm).toHaveBeenCalledTimes(1);

    tick(5);
    expect(playAlarm).toHaveBeenCalledTimes(1);
  });

  it('does not count break time as worked time', () => {
    const { result } = setup(1, 2);
    act(() => result.current.start());
    tick(62);
    expect(result.current.isBreak).toBe(true);
    expect(result.current.workedSeconds).toBe(60);

    tick(30);

    expect(result.current.workedSeconds).toBe(60);
  });

  it('goes back to work after the break, again switching only once', () => {
    const { result } = setup(1, 1);
    act(() => result.current.start());

    tick(60); // work -> break
    expect(result.current.isBreak).toBe(true);
    tick(60); // break -> work

    expect(result.current.isBreak).toBe(false);
    expect(playAlarm).toHaveBeenCalledTimes(2);
  });

  describe('real time vs. throttled timers', () => {
    it('keeps real time when the timer callbacks are delayed', () => {
      const { result } = setup();
      act(() => result.current.start());

      jumpClock(30); // 30s of wall clock, but only one interval callback ran

      expect(result.current.timeLeft).toBe(30);
      expect(result.current.workedSeconds).toBe(30);
    });

    it('accounts for several phases that elapsed while the window was suspended', () => {
      const { result } = setup(1, 1);
      act(() => result.current.start());

      jumpClock(10 * 60 + 30); // 5 full work+break cycles, then 30s into the next work phase

      expect(result.current.isBreak).toBe(false);
      expect(result.current.timeLeft).toBe(30);
      expect(result.current.workedSeconds).toBe(5 * 60 + 30);
      expect(playAlarm).toHaveBeenCalledTimes(1); // one alarm per update, not ten
    });

    it('does not lose time when the display did not change between ticks', () => {
      const { result } = setup();
      act(() => result.current.start());

      for (let i = 0; i < 40; i++) {
        act(() => {
          vi.advanceTimersByTime(250);
        });
      }

      expect(result.current.workedSeconds).toBe(10);
      expect(result.current.timeLeft).toBe(50);
    });
  });

  it('plays the alarm once per phase change under StrictMode too', () => {
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(StrictMode, null, children);
    const { result } = renderHook(() => usePomodoroTimer({ workTime: 1, breakTime: 2 }), { wrapper });
    act(() => result.current.start());

    tick(61);

    expect(result.current.isBreak).toBe(true);
    expect(playAlarm).toHaveBeenCalledTimes(1);
  });

  describe('settings changes', () => {
    it('restart the interval while the timer is not running', () => {
      const { result, rerender } = renderHook(
        ({ workTime }) => usePomodoroTimer({ workTime, breakTime: 5 }),
        { initialProps: { workTime: 25 } }
      );

      rerender({ workTime: 30 });

      expect(result.current.timeLeft).toBe(30 * 60);
    });

    it('do not disturb a running interval', () => {
      const { result, rerender } = renderHook(
        ({ workTime }) => usePomodoroTimer({ workTime, breakTime: 5 }),
        { initialProps: { workTime: 25 } }
      );
      act(() => result.current.start());
      tick(10);

      rerender({ workTime: 30 });

      expect(result.current.timeLeft).toBe(25 * 60 - 10);
    });
  });
});
