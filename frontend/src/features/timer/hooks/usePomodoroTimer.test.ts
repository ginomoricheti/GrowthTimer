import { createElement, StrictMode, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { invoke } from '@tauri-apps/api/core';
import { toast } from 'react-toastify';
import usePomodoroTimer from './usePomodoroTimer';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('react-toastify', () => ({ toast: { warning: vi.fn(), info: vi.fn() } }));

const preWarning = vi.hoisted(() => vi.fn());
vi.mock('../audio', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../audio')>()),
  playPreWarning: preWarning,
}));

const playAlarm = vi.fn();

const played: AudioStub[] = [];

class AudioStub {
  volume = 1;
  src: string;
  constructor(src: string) {
    this.src = src;
    played.push(this);
  }
  pause() {}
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

const setup = (workTime = 1, breakTime = 2, wrapUpTime = 0) =>
  renderHook(() => usePomodoroTimer({ workTime, breakTime, wrapUpTime }));

describe('usePomodoroTimer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('Audio', AudioStub);
    vi.mocked(invoke).mockResolvedValue(undefined);
  });

  afterEach(() => {
    played.length = 0;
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

  describe('wrap-up buffer', () => {
    // 1 min of work, a 2 min break and a 20 s buffer in between.
    const withBuffer = () => setup(1, 2, 20);

    it('is off by default: the break follows the work phase straight away', () => {
      const { result } = setup(1, 2);
      act(() => result.current.start());

      tick(60);

      expect(result.current.isBreak).toBe(true);
      expect(result.current.isWrapUp).toBe(false);
      expect(result.current.timeLeft).toBe(120);
    });

    it('counts down after the work phase, and that time is worked time', () => {
      const { result } = withBuffer();
      act(() => result.current.start());

      tick(60);
      expect(result.current.isWrapUp).toBe(true);
      expect(result.current.isBreak).toBe(false);
      expect(result.current.timeLeft).toBe(20);
      expect(result.current.workedSeconds).toBe(60);

      tick(5);
      expect(result.current.timeLeft).toBe(15);
      expect(result.current.workedSeconds).toBe(65);
    });

    it('plays the alarm when the work ends and again when the break starts', () => {
      const { result } = withBuffer();
      act(() => result.current.start());

      tick(60);
      expect(playAlarm).toHaveBeenCalledTimes(1);

      tick(20);
      expect(result.current.isBreak).toBe(true);
      expect(result.current.isWrapUp).toBe(false);
      expect(result.current.timeLeft).toBe(120);
      expect(result.current.workedSeconds).toBe(80);
      expect(playAlarm).toHaveBeenCalledTimes(2);
    });

    it('"Start break now" skips the rest of the buffer, keeps what was worked and plays no extra alarm', () => {
      const { result } = withBuffer();
      act(() => result.current.start());
      tick(60 + 8);

      act(() => result.current.startBreak());

      expect(result.current.isBreak).toBe(true);
      expect(result.current.isWrapUp).toBe(false);
      expect(result.current.timeLeft).toBe(120);
      expect(result.current.workedSeconds).toBe(68);
      expect(playAlarm).toHaveBeenCalledTimes(1);

      tick(10);
      expect(result.current.workedSeconds).toBe(68); // the break is not work
    });

    it('"Keep going" starts the buffer again, still counted as work', () => {
      const { result } = withBuffer();
      act(() => result.current.start());
      tick(60 + 15);

      act(() => result.current.keepGoing());
      expect(result.current.isWrapUp).toBe(true);
      expect(result.current.timeLeft).toBe(20);

      tick(20);
      expect(result.current.isBreak).toBe(true);
      expect(result.current.workedSeconds).toBe(60 + 15 + 20);
    });

    it('does nothing outside the buffer', () => {
      const { result } = withBuffer();
      act(() => result.current.start());
      tick(10);

      act(() => result.current.startBreak());
      act(() => result.current.keepGoing());

      expect(result.current.isBreak).toBe(false);
      expect(result.current.isWrapUp).toBe(false);
      expect(result.current.timeLeft).toBe(50);
    });

    it('can be paused and resumed, and the paused time is not worked', () => {
      const { result } = withBuffer();
      act(() => result.current.start());
      tick(60 + 5);

      act(() => result.current.stop());
      tick(30);
      expect(result.current.workedSeconds).toBe(65);
      expect(result.current.timeLeft).toBe(15);

      act(() => result.current.start());
      tick(15);
      expect(result.current.isBreak).toBe(true);
      expect(result.current.workedSeconds).toBe(80);
    });

    it('accounts for a buffer that elapsed while the window was hidden', () => {
      const { result } = withBuffer();
      act(() => result.current.start());

      // 60 s work + 20 s buffer + 30 s into the break, with no tick in between.
      jumpClock(110);

      expect(result.current.isBreak).toBe(true);
      expect(result.current.isWrapUp).toBe(false);
      expect(result.current.timeLeft).toBe(90);
      expect(result.current.workedSeconds).toBe(80);
      expect(playAlarm).toHaveBeenCalledTimes(1); // one alarm however many phases went by
    });

    it('is walked through again on the next cycle', () => {
      const { result } = withBuffer();
      act(() => result.current.start());

      tick(60 + 20 + 120); // work, buffer, break

      expect(result.current.isBreak).toBe(false);
      expect(result.current.isWrapUp).toBe(false);
      expect(result.current.timeLeft).toBe(60);

      tick(60);
      expect(result.current.isWrapUp).toBe(true);
      expect(result.current.workedSeconds).toBe(60 + 20 + 60);
    });
  });

  describe('alarm sound settings', () => {
    it('plays the chosen sound at the chosen volume', () => {
      const { result } = renderHook(() => usePomodoroTimer({ workTime: 1, breakTime: 2, sound: 'sound_3', volume: 100 }));
      act(() => result.current.start());

      tick(60);

      expect(played).toHaveLength(1);
      expect(played[0].src).toMatch(/sound_3/);
      expect(played[0].volume).toBe(1);
    });

    it('keeps the loudness it always had by default', () => {
      const { result } = setup();
      act(() => result.current.start());

      tick(60);

      expect(played[0].src).toMatch(/sound_6/);
      expect(played[0].volume).toBeCloseTo(0.07, 2);
    });

    it('plays nothing while muted, but the phase still changes', () => {
      const { result } = renderHook(() => usePomodoroTimer({ workTime: 1, breakTime: 2, muted: true }));
      act(() => result.current.start());

      tick(60);

      expect(played).toHaveLength(0);
      expect(result.current.isBreak).toBe(true);
    });

    it('applies a changed sound or mute to the next alarm without touching the running timer', () => {
      let sound = 'sound_1';
      let muted = false;
      const { result, rerender } = renderHook(() => usePomodoroTimer({ workTime: 1, breakTime: 1, sound, muted }));
      act(() => result.current.start());
      tick(60);
      expect(played.map((p) => p.src.match(/sound_\d+/)![0])).toEqual(['sound_1']);

      sound = 'sound_4';
      rerender();
      tick(60); // the break ends: alarm with the new sound
      expect(played.map((p) => p.src.match(/sound_\d+/)![0])).toEqual(['sound_1', 'sound_4']);

      muted = true;
      rerender();
      tick(60);
      expect(played).toHaveLength(2);
      expect(result.current.isActive).toBe(true);
    });
  });

  describe('soft pre-warning', () => {
    // 3 minutes of work, 2 of break, warning 60 s before the end.
    const warnAt60 = () =>
      renderHook(() => usePomodoroTimer({ workTime: 3, breakTime: 2, preWarning: 60, volume: 40 }));

    it('is off by default', () => {
      const { result } = setup(3, 2);
      act(() => result.current.start());

      tick(170);

      expect(preWarning).not.toHaveBeenCalled();
    });

    it('sounds once, when the phase gets within the set time of its end', () => {
      const { result } = warnAt60();
      act(() => result.current.start());

      tick(119);
      expect(preWarning).not.toHaveBeenCalled();

      tick(2); // 59 s left
      expect(preWarning).toHaveBeenCalledTimes(1);
      expect(preWarning).toHaveBeenCalledWith(expect.objectContaining({ volume: 40, muted: false }));

      tick(50);
      expect(preWarning).toHaveBeenCalledTimes(1);
    });

    it('does not sound again when paused and resumed inside the window', () => {
      const { result } = warnAt60();
      act(() => result.current.start());
      tick(130);
      expect(preWarning).toHaveBeenCalledTimes(1);

      act(() => result.current.stop());
      tick(5);
      act(() => result.current.start());
      tick(5);

      expect(preWarning).toHaveBeenCalledTimes(1);
    });

    it('sounds once in every phase, break included, and again after a reset', () => {
      const { result } = renderHook(() => usePomodoroTimer({ workTime: 3, breakTime: 2, preWarning: 30 }));
      act(() => result.current.start());

      tick(160); // work: warned at 150 s
      expect(preWarning).toHaveBeenCalledTimes(1);
      tick(20 + 95); // into the break, which is warned 30 s before its end (at 270 s)
      expect(preWarning).toHaveBeenCalledTimes(2);

      act(() => result.current.reset());
      act(() => result.current.start());
      tick(160);
      expect(preWarning).toHaveBeenCalledTimes(3);
    });

    it('is skipped for a phase shorter than the warning, which would sound as it starts', () => {
      const { result } = renderHook(() => usePomodoroTimer({ workTime: 1, breakTime: 1, preWarning: 60 }));
      act(() => result.current.start());

      tick(110);

      expect(preWarning).not.toHaveBeenCalled();
    });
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

describe('usePomodoroTimer phase alert', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('Audio', AudioStub);
    vi.mocked(invoke).mockResolvedValue(undefined);
  });

  afterEach(() => {
    played.length = 0;
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('schedules the end of the running phase on the backend and cancels it when paused', () => {
    const { result } = setup(1, 2);
    const startedAt = Date.now();

    act(() => result.current.start());
    expect(invoke).toHaveBeenCalledWith('schedule_phase_alert', {
      endsAtMs: startedAt + 60_000,
      title: 'Time for a break',
      body: 'Your work phase is over.',
    });

    act(() => result.current.stop());
    expect(invoke).toHaveBeenLastCalledWith('cancel_phase_alert');
  });

  it('announces the break ending once the work phase is over', () => {
    const { result } = setup(1, 2);
    act(() => result.current.start());

    tick(60);

    expect(invoke).toHaveBeenLastCalledWith('schedule_phase_alert', {
      endsAtMs: Date.now() + 120_000,
      title: 'Break over',
      body: 'Time to get back to work.',
    });
  });

  it('says to wrap up when the work phase is followed by a wrap-up', () => {
    const { result } = setup(1, 2, 30);

    act(() => result.current.start());

    expect(invoke).toHaveBeenCalledWith(
      'schedule_phase_alert',
      expect.objectContaining({ title: 'Work phase over' })
    );
  });
});

describe('usePomodoroTimer elastic timer', () => {
  type Elastic = { elasticRatio?: number; elasticBreakMax?: number; elasticReminder?: number };
  const elasticSetup = (workTime = 1, breakTime = 2, extra: Elastic & { wrapUpTime?: number; preWarning?: number } = {}) =>
    renderHook(() => usePomodoroTimer({ workTime, breakTime, elastic: true, ...extra }));

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('Audio', AudioStub);
    vi.mocked(invoke).mockResolvedValue(undefined);
  });

  afterEach(() => {
    played.length = 0;
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('does not start the break when the work phase ends: it counts up as overtime', () => {
    const { result } = elasticSetup();
    act(() => result.current.start());

    tick(60);
    expect(result.current.isOvertime).toBe(true);
    expect(result.current.isBreak).toBe(false);
    expect(result.current.timeLeft).toBe(0);

    tick(5);
    expect(result.current.timeLeft).toBe(5);
    expect(result.current.isActive).toBe(true);
  });

  it('counts the overtime as worked time', () => {
    const { result } = elasticSetup();
    act(() => result.current.start());

    tick(60 + 90);

    expect(result.current.workedSeconds).toBe(150);
  });

  it('is quiet: a soft chime once, not the alarm', () => {
    const { result } = elasticSetup();
    act(() => result.current.start());

    tick(60 + 30);

    expect(playAlarm).not.toHaveBeenCalled();
    expect(preWarning).toHaveBeenCalledTimes(1);
  });

  it('with the setting off the break starts as always', () => {
    const { result } = setup(1, 2);
    act(() => result.current.start());

    tick(60);

    expect(result.current.isOvertime).toBe(false);
    expect(result.current.isBreak).toBe(true);
    expect(playAlarm).toHaveBeenCalledTimes(1);
  });

  it('has no wrap-up: the overtime takes its place', () => {
    const { result } = elasticSetup(1, 2, { wrapUpTime: 30 });
    act(() => result.current.start());

    tick(60);

    expect(result.current.isOvertime).toBe(true);
    expect(result.current.isWrapUp).toBe(false);
  });

  it('takes the break on demand, as long as the whole block earns (worked / ratio)', () => {
    // 10 min of work + 15 of overtime = 25 min worked; one break minute per 5.
    const { result } = elasticSetup(10, 2, { elasticRatio: 5 });
    act(() => result.current.start());
    tick(10 * 60 + 15 * 60);

    act(() => result.current.startBreak());

    expect(result.current.isOvertime).toBe(false);
    expect(result.current.isBreak).toBe(true);
    expect(result.current.timeLeft).toBe(5 * 60);
    expect(result.current.workedSeconds).toBe(25 * 60);
    expect(playAlarm).not.toHaveBeenCalled();
  });

  it('never shortens the break below the normal one, nor lengthens it past the maximum', () => {
    const short = elasticSetup(5, 10, { elasticRatio: 5, elasticBreakMax: 30 });
    act(() => short.result.current.start());
    tick(5 * 60 + 60);
    act(() => short.result.current.startBreak());
    expect(short.result.current.timeLeft).toBe(10 * 60); // 6 / 5 = 1 min, raised to the normal break
    short.unmount();

    const long = elasticSetup(60, 5, { elasticRatio: 2, elasticBreakMax: 20 });
    act(() => long.result.current.start());
    tick(60 * 60 + 120);
    act(() => long.result.current.startBreak());
    expect(long.result.current.timeLeft).toBe(20 * 60); // 31 min, cut at the maximum
  });

  it('a maximum below the normal break cannot undercut it', () => {
    const { result } = elasticSetup(60, 10, { elasticRatio: 2, elasticBreakMax: 3 });
    act(() => result.current.start());
    tick(60 * 60);

    act(() => result.current.startBreak());

    expect(result.current.timeLeft).toBe(10 * 60);
  });

  it('counts the overtime that went by while the window was hidden', () => {
    const { result } = elasticSetup();
    act(() => result.current.start());

    jumpClock(60 + 10 * 60); // ten minutes past the end, with no tick in between

    expect(result.current.isOvertime).toBe(true);
    expect(result.current.timeLeft).toBe(10 * 60);
    expect(result.current.workedSeconds).toBe(11 * 60);
  });

  it('keeps the elapsed overtime through a pause', () => {
    const { result } = elasticSetup();
    act(() => result.current.start());
    tick(60 + 20);

    act(() => result.current.stop());
    tick(100); // paused: nothing counts
    expect(result.current.timeLeft).toBe(20);
    expect(result.current.isOvertime).toBe(true);

    act(() => result.current.start());
    tick(10);

    expect(result.current.timeLeft).toBe(30);
    expect(result.current.workedSeconds).toBe(90);
  });

  it('after the break the next work phase starts as usual, with the alarm', () => {
    const { result } = elasticSetup(1, 1);
    act(() => result.current.start());
    tick(60 + 30);
    act(() => result.current.startBreak());

    tick(60);

    expect(result.current.isBreak).toBe(false);
    expect(result.current.isOvertime).toBe(false);
    expect(playAlarm).toHaveBeenCalledTimes(1);
  });

  it('reminds once, softly, after the configured overtime', () => {
    const { result } = elasticSetup(1, 2, { elasticReminder: 2 });
    act(() => result.current.start());

    tick(60 + 119);
    expect(toast.info).not.toHaveBeenCalled();
    tick(1);
    expect(toast.info).toHaveBeenCalledTimes(1);
    tick(300);

    expect(toast.info).toHaveBeenCalledTimes(1);
    expect(preWarning).toHaveBeenCalledTimes(2); // entering overtime, and the reminder
  });

  it('does not remind when the reminder is off', () => {
    const { result } = elasticSetup(1, 2, { elasticReminder: 0 });
    act(() => result.current.start());

    tick(60 + 60 * 60);

    expect(toast.info).not.toHaveBeenCalled();
  });

  it('gives no pre-warning while in overtime', () => {
    const { result } = elasticSetup(2, 2, { preWarning: 30 });
    act(() => result.current.start());
    tick(120 - 30); // the warning before the end of the work phase
    expect(preWarning).toHaveBeenCalledTimes(1);

    tick(30 + 200);

    expect(preWarning).toHaveBeenCalledTimes(2); // only the soft chime of the overtime itself
  });

  it('is announced to the backend as a phase end that leads to overtime, and not scheduled once in it', () => {
    const { result } = elasticSetup();
    act(() => result.current.start());
    expect(invoke).toHaveBeenCalledWith(
      'schedule_phase_alert',
      expect.objectContaining({ title: 'Work phase over', body: 'Take a break when you are ready.' })
    );

    tick(60 + 5);

    expect(invoke).toHaveBeenLastCalledWith('cancel_phase_alert');
  });

  it('a reset ends the overtime', () => {
    const { result } = elasticSetup();
    act(() => result.current.start());
    tick(60 + 30);

    act(() => result.current.reset());

    expect(result.current.isOvertime).toBe(false);
    expect(result.current.timeLeft).toBe(60);
    expect(result.current.workedSeconds).toBe(0);
  });
});
