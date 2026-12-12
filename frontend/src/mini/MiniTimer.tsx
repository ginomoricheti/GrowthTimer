import { useEffect, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { emit, listen } from '@tauri-apps/api/event';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faExpand, faPause, faPlay, faRotateRight } from '@fortawesome/free-solid-svg-icons';
import {
  formatClock,
  MINI_READY_EVENT,
  phaseText,
  secondsLeft,
  TIMER_COMMAND_EVENT,
  TIMER_STATE_EVENT,
  type TimerCommand,
  type TimerState,
} from '@/shared/miniTimer';
import styles from './MiniTimer.module.css';

const TICK_MS = 250;

/** How far the pointer may wander and still count as a click. */
const CLICK_SLOP_PX = 4;

const NO_TIMER: TimerState = { status: 'idle', isBreak: false, wrapUp: false, endsAt: 0, remainingMs: 0 };

const send = (command: TimerCommand) => void emit(TIMER_COMMAND_EVENT, command).catch(() => {});
const restore = () => void invoke('restore_main_window').catch(() => {});

/**
 * A click on the widget opens the app; pressing and moving drags the window instead.
 * The window's own drag region cannot do both: it swallows the click.
 */
const pressWidget = (event: ReactMouseEvent) => {
  if (event.button !== 0 || (event.target as HTMLElement).closest('button')) return;

  const startX = event.clientX;
  const startY = event.clientY;
  const stop = () => {
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
  };
  const onMove = (move: MouseEvent) => {
    if (Math.hypot(move.clientX - startX, move.clientY - startY) <= CLICK_SLOP_PX) return;
    stop();
    void getCurrentWindow().startDragging().catch(() => {});
  };
  const onUp = () => {
    stop();
    restore();
  };
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
};

/** The timer in a corner of the screen while the main window is minimized. */
const MiniTimer = () => {
  const [state, setState] = useState<TimerState>(NO_TIMER);
  const [now, setNow] = useState(() => Date.now());

  // Listen first, then say we are ready: the main window answers with the current state.
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let closed = false;
    listen<TimerState>(TIMER_STATE_EVENT, ({ payload }) => {
      setState(payload);
      setNow(Date.now());
    })
      .then((stop) => {
        if (closed) stop();
        else unlisten = stop;
        return emit(MINI_READY_EVENT);
      })
      .catch(() => {});
    return () => {
      closed = true;
      unlisten?.();
    };
  }, []);

  const running = state.status === 'running';
  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(interval);
  }, [running, state.endsAt]);

  // The background follows the phase, like the main page (see index.css).
  useEffect(() => {
    const root = document.documentElement;
    if (state.status === 'idle') delete root.dataset.timer;
    else root.dataset.timer = state.status === 'paused' ? 'paused' : state.isBreak ? 'break' : 'work';
  }, [state.status, state.isBreak]);

  return (
    <main className={styles.widget} onMouseDown={pressWidget} title="Click to open Growth Timer, drag to move">
      <div className={styles.readout}>
        <span className={styles.time}>{formatClock(secondsLeft(state, now))}</span>
        <span className={styles.phase}>{phaseText(state)}</span>
      </div>

      <div className={styles.buttons}>
        <button
          type="button"
          className={styles.button}
          onClick={() => send('toggle')}
          aria-label={running ? 'Pause timer' : 'Start timer'}
        >
          <FontAwesomeIcon icon={running ? faPause : faPlay} />
        </button>
        {state.status === 'paused' && (
          <button type="button" className={styles.button} onClick={() => send('reset')} aria-label="Reset timer">
            <FontAwesomeIcon icon={faRotateRight} />
          </button>
        )}
        <button
          type="button"
          className={styles.button}
          onClick={restore}
          aria-label="Open Growth Timer"
        >
          <FontAwesomeIcon icon={faExpand} />
        </button>
      </div>
    </main>
  );
};

export default MiniTimer;
