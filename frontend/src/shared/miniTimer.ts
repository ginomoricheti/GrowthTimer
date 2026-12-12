/** What the main window and the minimized widget say to each other. */
export const TIMER_STATE_EVENT = 'timer-state';
export const MINI_READY_EVENT = 'mini-ready';
export const TIMER_COMMAND_EVENT = 'timer-command';

/**
 * The timer as the widget needs it. Sent only when it changes, never every second:
 * the widget counts down by itself from `endsAt` while running.
 */
export type TimerState = {
  status: 'idle' | 'running' | 'paused';
  isBreak: boolean;
  wrapUp: boolean;
  /** Elastic timer: the work phase is over and the clock counts up. `endsAt` is then when it began. */
  overtime: boolean;
  /** Running: wall-clock ms at which the current phase ends. */
  endsAt: number;
  /** Idle/paused: ms left in the current phase (in overtime, how much of it has elapsed). */
  remainingMs: number;
};

export type TimerCommand = 'toggle' | 'reset';

export const secondsLeft = (state: TimerState, now: number): number => {
  if (state.overtime) {
    const elapsedMs = state.status === 'running' ? now - state.endsAt : state.remainingMs;
    return Math.max(0, Math.floor(elapsedMs / 1000));
  }
  return state.status === 'running'
    ? Math.max(0, Math.ceil((state.endsAt - now) / 1000))
    : Math.ceil(state.remainingMs / 1000);
};

/** `mm:ss`; minutes keep counting past 59 rather than rolling into hours. */
export const formatClock = (seconds: number): string => {
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
};

/** The same words the main timer uses for its phase label. */
export const phaseText = ({ status, isBreak, wrapUp, overtime }: TimerState): string => {
  if (status === 'idle') return 'Ready';
  if (status === 'paused') return 'Paused';
  if (isBreak) return 'Break';
  if (overtime) return 'Overtime';
  return wrapUp ? 'Wrap up' : 'Work';
};

/** What the clock shows: the time left, or `+mm:ss` of overtime. */
export const clockText = (state: TimerState, now: number): string =>
  `${state.overtime ? '+' : ''}${formatClock(secondsLeft(state, now))}`;
