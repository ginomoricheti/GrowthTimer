import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { invoke } from '@tauri-apps/api/core';
import usePomodoroTimer from './usePomodoroTimer';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@/assets/sounds/sound_6.mp3', () => ({ default: 'alarm.mp3' }));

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

const setup = (workTime = 1, breakTime = 2) => {
  const onModeChange = vi.fn();
  const hook = renderHook(() => usePomodoroTimer({ workTime, breakTime, onModeChange }));
  return { ...hook, onModeChange };
};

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
    expect(result.current.timeLeft).toBe(55);
    expect(result.current.workedSeconds).toBe(5);
    expect(invoke).toHaveBeenCalledWith('allow_sleep');
  });

  it('resumes from where it was paused', () => {
    const { result } = setup();
    act(() => result.current.start());
    tick(5);
    act(() => result.current.stop());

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
    expect(result.current.isBreak).toBe(false);
    expect(result.current.timeLeft).toBe(60);
    expect(result.current.workedSeconds).toBe(0);
  });

  it('switches from work to break exactly once when the work interval ends', () => {
    const { result, onModeChange } = setup(1, 2);
    act(() => result.current.start());

    tick(60); // work interval fully elapsed
    expect(result.current.isBreak).toBe(false);

    tick(2); // crosses the boundary (and one tick beyond it)

    expect(result.current.isBreak).toBe(true);
    expect(result.current.timeLeft).toBeGreaterThanOrEqual(118);
    expect(result.current.timeLeft).toBeLessThanOrEqual(120);
    expect(onModeChange).toHaveBeenCalledTimes(1);
    expect(onModeChange).toHaveBeenCalledWith(true);
    expect(playAlarm).toHaveBeenCalledTimes(1);
  });

  it('does not count break time as worked time', () => {
    const { result } = setup(1, 2);
    act(() => result.current.start());
    tick(62);
    expect(result.current.isBreak).toBe(true);
    const workedAtBreakStart = result.current.workedSeconds;

    tick(30);

    expect(result.current.workedSeconds).toBe(workedAtBreakStart);
  });

  it('goes back to work after the break, again switching only once', () => {
    const { result, onModeChange } = setup(1, 1);
    act(() => result.current.start());

    tick(62); // work -> break
    tick(62); // break -> work

    expect(result.current.isBreak).toBe(false);
    expect(onModeChange).toHaveBeenCalledTimes(2);
    expect(onModeChange).toHaveBeenLastCalledWith(false);
    expect(playAlarm).toHaveBeenCalledTimes(2);
  });
});
