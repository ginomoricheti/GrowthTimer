import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { playAlarm, playPreWarning } from '../audio';
import usePhaseAlert from './usePhaseAlert';
import { elasticBreakMs, type ElasticRules } from '../elastic';
import { DEFAULT_SETTINGS, type TimerSettings } from '../storage';
import { invoke } from '@tauri-apps/api/core';
import { toast } from 'react-toastify';
import { getErrorMessage } from '@/shared/utils/errors';

/** Lengths in minutes (wrap-up and pre-warning in seconds), plus how the alarm sounds. Whatever is left out takes its default. */
type UsePomodoroTimerProps = Pick<TimerSettings, 'workTime' | 'breakTime'> & Partial<TimerSettings>;

type Durations = { workMs: number; breakMs: number; wrapUpMs: number; elastic: ElasticRules | null };

type TimerState = {
  status: 'idle' | 'running' | 'paused';
  isBreak: boolean;
  /**
   * The work phase is over and the wrap-up buffer is counting down. It is still
   * worked time; when it runs out (or the user asks) the break starts.
   */
  wrapUp: boolean;
  /**
   * Elastic timer: the work phase is over and the clock counts up, still as worked
   * time, until the user takes the break. Then `phaseEndsAt` is when the overtime
   * began and `remainingMs`, while paused, how much of it has elapsed.
   */
  overtime: boolean;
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
  overtime: false,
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
const advance = (state: TimerState, now: number, { workMs, breakMs, wrapUpMs, elastic }: Durations): TimerState => {
  if (state.status !== 'running') return state;

  let { isBreak, wrapUp, overtime, phaseEndsAt, workedMs, phaseChanges } = state;
  let cursor = state.updatedAt;

  // In overtime there is no end to reach: the time just keeps adding up.
  while (!overtime && now >= phaseEndsAt) {
    // The wrap-up is worked time too: only the break is not.
    if (!isBreak) workedMs += phaseEndsAt - cursor;
    cursor = phaseEndsAt;
    if (!isBreak && !wrapUp && elastic) {
      // The phase ends quietly (the window chimes softly): the user decides when the break starts.
      overtime = true;
      break;
    }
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

  return { ...state, isBreak, wrapUp, overtime, phaseEndsAt, workedMs, phaseChanges, updatedAt: now };
};

/** Overtime counts up from when it began; every other phase counts down to its end. */
const secondsLeft = (state: TimerState) => {
  if (state.overtime) {
    const elapsedMs = state.status === 'running' ? state.updatedAt - state.phaseEndsAt : state.remainingMs;
    return Math.max(0, Math.floor(elapsedMs / 1000));
  }
  return state.status === 'running'
    ? Math.max(0, Math.ceil((state.phaseEndsAt - state.updatedAt) / 1000))
    : Math.ceil(state.remainingMs / 1000);
};

const workedSecondsOf = (state: TimerState) => Math.floor(state.workedMs / 1000);

const looksTheSame = (a: TimerState, b: TimerState) =>
  a.isBreak === b.isBreak &&
  a.wrapUp === b.wrapUp &&
  a.overtime === b.overtime &&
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
        // Overtime picks up the elapsed time it had; the others the time they had left.
        phaseEndsAt: state.overtime ? action.now - state.remainingMs : action.now + state.remainingMs,
        updatedAt: action.now,
      };

    case 'startBreak': {
      const current = advance(state, action.now, action.durations);
      if (current.status !== 'running' || !(current.wrapUp || current.overtime)) return current;
      const { breakMs, workMs, elastic } = action.durations;
      // After overtime the break is earned by the whole block: its phase plus the extra time.
      const length =
        current.overtime && elastic ? elasticBreakMs(workMs + (action.now - current.phaseEndsAt), elastic) : breakMs;
      // The user's own choice, so no alarm: `phaseChanges` is left alone.
      return { ...current, wrapUp: false, overtime: false, isBreak: true, phaseEndsAt: action.now + length };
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
        remainingMs: current.overtime
          ? Math.max(0, action.now - current.phaseEndsAt)
          : Math.max(0, current.phaseEndsAt - action.now),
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
      // A running timer keeps the phase it started with, and overtime has no length to change.
      if (state.status === 'running' || state.overtime) return state;
      const { workMs, breakMs, wrapUpMs } = action.durations;
      const remainingMs = state.isBreak ? breakMs : state.wrapUp ? wrapUpMs : workMs;
      return remainingMs === state.remainingMs ? state : { ...state, remainingMs };
    }
  }
};

const usePomodoroTimer = (props: UsePomodoroTimerProps) => {
  const { workTime, breakTime } = props;
  const { wrapUpTime, preWarning, sound, volume, muted, elastic, elasticRatio, elasticBreakMax, elasticReminder } = {
    ...DEFAULT_SETTINGS,
    ...props,
  };
  const durations = useMemo<Durations>(
    () => ({
      workMs: toMs(workTime),
      breakMs: toMs(breakTime),
      wrapUpMs: Math.max(0, Math.round(wrapUpTime * 1000)),
      // The earned break is at least the normal one; the maximum cannot undercut it.
      elastic: elastic
        ? {
            ratio: elasticRatio,
            minBreakMs: toMs(breakTime),
            maxBreakMs: Math.max(toMs(breakTime), toMs(elasticBreakMax)),
          }
        : null,
    }),
    [workTime, breakTime, wrapUpTime, elastic, elasticRatio, elasticBreakMax]
  );
  const [state, dispatch] = useReducer(reducer, durations, initialState);

  // Changing the settings while the timer isn't running restarts the phase.
  useEffect(() => {
    dispatch({ type: 'durations', durations });
  }, [durations]);

  const tickNow = useCallback(() => dispatch({ type: 'tick', now: Date.now(), durations }), [durations]);

  useEffect(() => {
    if (state.status !== 'running') return;

    const interval = setInterval(tickNow, TICK_MS);
    return () => clearInterval(interval);
  }, [state.status, tickNow]);

  // The tick can be throttled while the window is minimized; the backend says when the phase is over.
  usePhaseAlert({
    // Overtime has no end to announce.
    running: state.status === 'running' && !state.overtime,
    phaseEndsAt: state.phaseEndsAt,
    isBreak: state.isBreak,
    isWrapUp: state.wrapUp,
    workEnds: durations.elastic ? 'overtime' : durations.wrapUpMs > 0 ? 'wrap-up' : 'break',
    onDue: tickNow,
  });

  // Read when a sound plays, so a changed sound, volume or mute applies to the next one
  // without restarting anything.
  const audio = useRef({ sound, volume, muted });
  useEffect(() => {
    audio.current = { sound, volume, muted };
  }, [sound, volume, muted]);

  // The alarm is a reaction to the phase flipping, not part of the state update.
  const alarmsPlayed = useRef(0);
  useEffect(() => {
    if (state.phaseChanges > alarmsPlayed.current) {
      alarmsPlayed.current = state.phaseChanges;
      playAlarm(audio.current);
    }
  }, [state.phaseChanges]);

  // The soft warning: once per phase, when it gets within `preWarning` seconds of the end.
  // The flag is re-armed whenever the phase is seen with more time left than that, which
  // happens at the start of every phase and after a reset, but not on pause and resume.
  const warned = useRef(false);
  useEffect(() => {
    if (preWarning === 0 || state.status !== 'running' || state.wrapUp || state.overtime) return;
    const phaseMs = state.isBreak ? durations.breakMs : durations.workMs;
    if (phaseMs <= preWarning * 1000) return; // it would sound the moment the phase starts

    if (secondsLeft(state) > preWarning) {
      warned.current = false;
    } else if (!warned.current) {
      warned.current = true;
      playPreWarning(audio.current);
    }
  }, [state, preWarning, durations]);

  // Overtime starts quietly: a soft chime says the block is over, and another one, once, after
  // `elasticReminder` minutes so it cannot run for hours unnoticed.
  const overtimeAnnounced = useRef(false);
  useEffect(() => {
    if (!state.overtime) {
      overtimeAnnounced.current = false;
    } else if (!overtimeAnnounced.current) {
      overtimeAnnounced.current = true;
      playPreWarning(audio.current);
    }
  }, [state.overtime]);

  const overtimeReminded = useRef(false);
  useEffect(() => {
    if (!state.overtime) {
      overtimeReminded.current = false;
      return;
    }
    if (elasticReminder === 0 || state.status !== 'running' || overtimeReminded.current) return;
    if (secondsLeft(state) >= elasticReminder * 60) {
      overtimeReminded.current = true;
      playPreWarning(audio.current);
      toast.info(`You are ${elasticReminder} minutes past your block. Take a break when you can.`, {
        toastId: 'overtime_reminder',
      });
    }
  }, [state, elasticReminder]);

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
    /** Elastic timer: `timeLeft` counts up from the end of the work phase. */
    isOvertime: state.overtime,
    isActive: state.status === 'running',
    status: state.status,
    start,
    stop,
    reset,
    startBreak,
    keepGoing,
    workedSeconds: workedSecondsOf(state),
    /** Running: when the phase ends. Idle/paused: how much of it is left. For the minimized widget. */
    phaseEndsAt: state.phaseEndsAt,
    remainingMs: state.remainingMs,
  };
};

export default usePomodoroTimer;
