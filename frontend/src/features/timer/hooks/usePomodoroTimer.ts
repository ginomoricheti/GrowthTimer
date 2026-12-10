import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import sound from '@/assets/sounds/sound_6.mp3';
import { invoke } from '@tauri-apps/api/core';
import { toast } from 'react-toastify';
import { getErrorMessage } from '@/shared/utils/errors';

type UsePomodoroTimerProps = {
  /** Minutes */
  workTime: number;
  /** Minutes */
  breakTime: number;
  /** Seconds of extra work offered after the work phase ends, before the break. 0 goes straight to the break. */
  wrapUpTime?: number;
};

type Durations = { workMs: number; breakMs: number; wrapUpMs: number };

type TimerState = {
  status: 'idle' | 'running' | 'paused';
  isBreak: boolean;
  /**
   * The work phase is over and the wrap-up buffer is counting down. It is still
   * worked time; when it runs out (or the user asks) the break starts.
   */
  wrapUp: boolean;
  /** Running: wall-clock ms at which the current phase ends. */
  phaseEndsAt: number;
  /** Idle/paused: ms left in the current phase. */
  remainingMs: number;
  /** Work time accumulated up to `updatedAt`. */
  workedMs: number;
  /** Wall-clock ms of the last update; worked time is accounted up to here. */
  updatedAt: number;
  /** How many times the phase flipped; the alarm reacts to it. */
  phaseChanges: number;
};

type Action =
  | { type: 'start'; now: number }
  | { type: 'startBreak'; now: number; durations: Durations }
  | { type: 'keepGoing'; now: number; durations: Durations }
  | { type: 'stop'; now: number; durations: Durations }
  | { type: 'tick'; now: number; durations: Durations }
  | { type: 'reset'; durations: Durations }
  | { type: 'durations'; durations: Durations };

const TICK_MS = 250;
const MIN_PHASE_MS = 1000;

const toMs = (minutes: number) => Math.max(MIN_PHASE_MS, Math.round(minutes * 60_000));

const initialState = ({ workMs }: Durations): TimerState => ({
  status: 'idle',
  isBreak: false,
  wrapUp: false,
  phaseEndsAt: 0,
  remainingMs: workMs,
  workedMs: 0,
  updatedAt: 0,
  phaseChanges: 0,
});

/**
 * Moves a running timer forward to `now`. Everything is derived from the
 * wall clock, so a throttled or suspended window can't make it fall behind;
 * if several phases elapsed meanwhile they are all accounted for.
 */
const advance = (state: TimerState, now: number, { workMs, breakMs, wrapUpMs }: Durations): TimerState => {
  if (state.status !== 'running') return state;

  let { isBreak, wrapUp, phaseEndsAt, workedMs, phaseChanges } = state;
  let cursor = state.updatedAt;

  while (now >= phaseEndsAt) {
    // The wrap-up is worked time too: only the break is not.
    if (!isBreak) workedMs += phaseEndsAt - cursor;
    cursor = phaseEndsAt;
    if (!isBreak && !wrapUp && wrapUpMs > 0) {
      wrapUp = true;
      phaseEndsAt += wrapUpMs;
    } else {
      wrapUp = false;
      isBreak = !isBreak;
      phaseEndsAt += isBreak ? breakMs : workMs;
    }
    phaseChanges += 1;
  }
  if (!isBreak) workedMs += now - cursor;

  return { ...state, isBreak, wrapUp, phaseEndsAt, workedMs, phaseChanges, updatedAt: now };
};

const secondsLeft = (state: TimerState) =>
  state.status === 'running'
    ? Math.max(0, Math.ceil((state.phaseEndsAt - state.updatedAt) / 1000))
    : Math.ceil(state.remainingMs / 1000);

const workedSecondsOf = (state: TimerState) => Math.floor(state.workedMs / 1000);

const looksTheSame = (a: TimerState, b: TimerState) =>
  a.isBreak === b.isBreak &&
  a.wrapUp === b.wrapUp &&
  a.phaseChanges === b.phaseChanges &&
  secondsLeft(a) === secondsLeft(b) &&
  workedSecondsOf(a) === workedSecondsOf(b);

const reducer = (state: TimerState, action: Action): TimerState => {
  switch (action.type) {
    case 'start':
      if (state.status === 'running') return state;
      return {
        ...state,
        status: 'running',
        phaseEndsAt: action.now + state.remainingMs,
        updatedAt: action.now,
      };

    case 'startBreak': {
      const current = advance(state, action.now, action.durations);
      if (current.status !== 'running' || !current.wrapUp) return current;
      // The user's own choice, so no alarm: `phaseChanges` is left alone.
      return { ...current, wrapUp: false, isBreak: true, phaseEndsAt: action.now + action.durations.breakMs };
    }

    case 'keepGoing': {
      const current = advance(state, action.now, action.durations);
      if (current.status !== 'running' || !current.wrapUp) return current;
      return { ...current, phaseEndsAt: action.now + action.durations.wrapUpMs };
    }

    case 'stop': {
      if (state.status !== 'running') return state;
      const current = advance(state, action.now, action.durations);
      return {
        ...current,
        status: 'paused',
        remainingMs: Math.max(0, current.phaseEndsAt - action.now),
      };
    }

    case 'tick': {
      const next = advance(state, action.now, action.durations);
      // Nothing visible changed: keep the old state so React skips the render.
      // `advance` works from `updatedAt`, so the skipped time isn't lost.
      return looksTheSame(state, next) ? state : next;
    }

    case 'reset':
      return initialState(action.durations);

    case 'durations': {
      // A running timer keeps the phase it started with.
      if (state.status === 'running') return state;
      const { workMs, breakMs, wrapUpMs } = action.durations;
      const remainingMs = state.isBreak ? breakMs : state.wrapUp ? wrapUpMs : workMs;
      return remainingMs === state.remainingMs ? state : { ...state, remainingMs };
    }
  }
};

const playAlarm = () => {
  const alarm = new Audio(sound);
  alarm.volume = 0.07;
  alarm.play().catch(() => {
    // Autoplay can be blocked; the visual phase change is still shown.
  });
};

const usePomodoroTimer = ({ workTime, breakTime, wrapUpTime = 0 }: UsePomodoroTimerProps) => {
  const durations = useMemo<Durations>(
    () => ({ workMs: toMs(workTime), breakMs: toMs(breakTime), wrapUpMs: Math.max(0, Math.round(wrapUpTime * 1000)) }),
    [workTime, breakTime, wrapUpTime]
  );
  const [state, dispatch] = useReducer(reducer, durations, initialState);

  // Changing the settings while the timer isn't running restarts the phase.
  useEffect(() => {
    dispatch({ type: 'durations', durations });
  }, [durations]);

  useEffect(() => {
    if (state.status !== 'running') return;

    const interval = setInterval(
      () => dispatch({ type: 'tick', now: Date.now(), durations }),
      TICK_MS
    );
    return () => clearInterval(interval);
  }, [state.status, durations]);

  // The alarm is a reaction to the phase flipping, not part of the state update.
  const alarmsPlayed = useRef(0);
  useEffect(() => {
    if (state.phaseChanges > alarmsPlayed.current) {
      alarmsPlayed.current = state.phaseChanges;
      playAlarm();
    }
  }, [state.phaseChanges]);

  const start = useCallback(() => {
    if (state.status === 'running') return;
    dispatch({ type: 'start', now: Date.now() });
    invoke('prevent_sleep').catch(error =>
      toast.warning(`The computer may go to sleep during the session: ${getErrorMessage(error)}`, {
        toastId: 'prevent_sleep',
      })
    );
  }, [state.status]);

  const stop = useCallback(() => {
    dispatch({ type: 'stop', now: Date.now(), durations });
    invoke('allow_sleep').catch(error =>
      toast.warning(`Could not release the sleep lock: ${getErrorMessage(error)}`, { toastId: 'allow_sleep' })
    );
  }, [durations]);

  const startBreak = useCallback(() => dispatch({ type: 'startBreak', now: Date.now(), durations }), [durations]);
  const keepGoing = useCallback(() => dispatch({ type: 'keepGoing', now: Date.now(), durations }), [durations]);

  const reset = useCallback(() => {
    stop();
    dispatch({ type: 'reset', durations });
  }, [stop, durations]);

  return {
    timeLeft: secondsLeft(state),
    isBreak: state.isBreak,
    isWrapUp: state.wrapUp,
    isActive: state.status === 'running',
    status: state.status,
    start,
    stop,
    reset,
    startBreak,
    keepGoing,
    workedSeconds: workedSecondsOf(state),
  };
};

export default usePomodoroTimer;
