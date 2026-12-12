import { useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

/** Sent by the backend when the scheduled end of the phase arrives. */
const PHASE_DUE_EVENT = 'phase-due';

type Props = {
  running: boolean;
  /** Wall-clock ms at which the running phase ends. */
  phaseEndsAt: number;
  isBreak: boolean;
  isWrapUp: boolean;
  /** What the end of the work phase leads to. */
  workEnds: 'break' | 'wrap-up' | 'overtime';
  /** The phase is over, on the backend's clock: bring the timer up to date. */
  onDue: () => void;
};

/** What the notification says when the phase that is running ends. */
const messageFor = ({ isBreak, isWrapUp, workEnds }: Pick<Props, 'isBreak' | 'isWrapUp' | 'workEnds'>) => {
  if (isBreak) return { title: 'Break over', body: 'Time to get back to work.' };
  if (!isWrapUp && workEnds === 'wrap-up') return { title: 'Work phase over', body: 'Wrap up what you are doing.' };
  if (workEnds === 'overtime') return { title: 'Work phase over', body: 'Take a break when you are ready.' };
  return { title: 'Time for a break', body: 'Your work phase is over.' };
};

/**
 * The web view throttles its timers while the window is minimized, so the timer's
 * own tick can notice the end of a phase late. The backend also waits for it, and
 * says so with an event (and a system notification when the window is out of focus).
 * Outside Tauri there is no backend and the timer simply relies on its own tick.
 */
const usePhaseAlert = ({ running, phaseEndsAt, isBreak, isWrapUp, workEnds, onDue }: Props) => {
  const handleDue = useRef(onDue);
  useEffect(() => {
    handleDue.current = onDue;
  });

  // Nothing to cancel until something has been scheduled.
  const scheduled = useRef(false);
  useEffect(() => {
    if (running) {
      scheduled.current = true;
      void invoke('schedule_phase_alert', {
        endsAtMs: phaseEndsAt,
        ...messageFor({ isBreak, isWrapUp, workEnds }),
      })?.catch(() => {});
    } else if (scheduled.current) {
      scheduled.current = false;
      void invoke('cancel_phase_alert')?.catch(() => {});
    }
  }, [running, phaseEndsAt, isBreak, isWrapUp, workEnds]);

  useEffect(() => {
    let closed = false;
    let stop: (() => void) | undefined;
    listen(PHASE_DUE_EVENT, () => handleDue.current())
      .then(unlisten => (closed ? unlisten() : (stop = unlisten)))
      .catch(() => {});
    return () => {
      closed = true;
      stop?.();
    };
  }, []);
};

export default usePhaseAlert;
