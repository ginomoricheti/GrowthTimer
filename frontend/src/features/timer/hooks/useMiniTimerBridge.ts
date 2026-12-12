import { useEffect, useMemo, useRef } from 'react';
import { emit, listen } from '@tauri-apps/api/event';
import {
  MINI_READY_EVENT,
  TIMER_COMMAND_EVENT,
  TIMER_STATE_EVENT,
  type TimerCommand,
  type TimerState,
} from '@/shared/miniTimer';

type Props = {
  status: TimerState['status'];
  isBreak: boolean;
  isWrapUp: boolean;
  isOvertime: boolean;
  phaseEndsAt: number;
  remainingMs: number;
  /** What the widget asked for; runs the same code as the timer's own buttons. */
  onCommand: (command: TimerCommand) => void;
};

/**
 * Lets the minimized widget follow the timer and drive it. The timer stays here,
 * in the main window: the widget gets the state only when it changes (it counts
 * down by itself from `endsAt`) and answers with commands. Outside Tauri the
 * events do not exist, and the timer simply works without the widget.
 */
const useMiniTimerBridge = ({ status, isBreak, isWrapUp, isOvertime, phaseEndsAt, remainingMs, onCommand }: Props) => {
  const state = useMemo<TimerState>(
    () => ({ status, isBreak, wrapUp: isWrapUp, overtime: isOvertime, endsAt: phaseEndsAt, remainingMs }),
    [status, isBreak, isWrapUp, isOvertime, phaseEndsAt, remainingMs]
  );

  const latest = useRef(state);
  const handleCommand = useRef(onCommand);
  useEffect(() => {
    handleCommand.current = onCommand;
  });

  useEffect(() => {
    latest.current = state;
    void emit(TIMER_STATE_EVENT, state).catch(() => {});
  }, [state]);

  useEffect(() => {
    let closed = false;
    const unlisteners: (() => void)[] = [];
    const subscribe = <T,>(event: string, handler: (payload: T) => void) => {
      listen<T>(event, ({ payload }) => handler(payload))
        .then((stop) => (closed ? stop() : unlisteners.push(stop)))
        .catch(() => {});
    };

    // A widget that loaded after the last change has not seen the state yet.
    subscribe(MINI_READY_EVENT, () => void emit(TIMER_STATE_EVENT, latest.current).catch(() => {}));
    subscribe<TimerCommand>(TIMER_COMMAND_EVENT, (command) => handleCommand.current(command));

    return () => {
      closed = true;
      unlisteners.forEach((stop) => stop());
    };
  }, []);
};

export default useMiniTimerBridge;
