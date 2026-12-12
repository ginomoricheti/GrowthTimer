import { useEffect } from 'react';
import { isKeyTakenElsewhere } from './keyboardGuard';

type TimerControls = {
  isActive: boolean;
  start: () => void;
  stop: () => void;
  reset: () => void;
  /** N: bring the cursor to the thought-parking field. */
  onCapture?: () => void;
};

/**
 * Space starts / pauses the timer, R resets it and N goes to the thought-parking field.
 *
 * R only works while the timer is not running, so a stray key press can't wipe
 * a session in progress (pause first, then reset). Nothing fires while typing,
 * on a focused control, or while a dialog is open.
 */
const useTimerShortcuts = ({ isActive, start, stop, reset, onCapture }: TimerControls) => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.defaultPrevented) return;
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      if (isKeyTakenElsewhere(event)) return;

      if (event.code === 'Space') {
        event.preventDefault(); // don't scroll the page
        if (isActive) stop();
        else start();
      } else if (event.code === 'KeyR' && !isActive) {
        reset();
      } else if (event.code === 'KeyN' && onCapture) {
        event.preventDefault(); // the letter must not be typed into the field it focuses
        onCapture();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isActive, start, stop, reset, onCapture]);
};

export default useTimerShortcuts;
