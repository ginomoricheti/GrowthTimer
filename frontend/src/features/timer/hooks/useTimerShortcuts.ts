import { useEffect } from 'react';

type TimerControls = {
  isActive: boolean;
  start: () => void;
  stop: () => void;
  reset: () => void;
};

/** Elements where a key press means something else (typing, activating a control). */
const OWN_KEYS = 'input, textarea, select, button, a, [contenteditable="true"]';

/**
 * Space starts / pauses the timer and R resets it.
 *
 * R only works while the timer is not running, so a stray key press can't wipe
 * a session in progress (pause first, then reset). Nothing fires while typing,
 * on a focused control, or while a dialog is open.
 */
const useTimerShortcuts = ({ isActive, start, stop, reset }: TimerControls) => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.defaultPrevented) return;
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      if (event.target instanceof Element && event.target.closest(OWN_KEYS)) return;
      if (document.querySelector('[role="dialog"]')) return;

      if (event.code === 'Space') {
        event.preventDefault(); // don't scroll the page
        if (isActive) stop();
        else start();
      } else if (event.code === 'KeyR' && !isActive) {
        reset();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isActive, start, stop, reset]);
};

export default useTimerShortcuts;
