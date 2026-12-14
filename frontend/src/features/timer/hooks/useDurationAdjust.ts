import { useCallback, useEffect, useRef } from 'react';
import { isKeyTakenElsewhere } from './keyboardGuard';

/** `current` moved by `delta` minutes, kept inside the allowed range. */
export const adjustedMinutes = (current: number, delta: number, { min, max }: { min: number; max: number }) =>
  Math.min(max, Math.max(min, current + delta));

/** One notch of a mouse wheel reports about 100, so a notch is one step; a trackpad needs a longer swipe. */
const WHEEL_PX_PER_STEP = 100;
const SHIFT_MULTIPLIER = 5;

type Options = {
  /** False while the phase is running (or anywhere else the length must not change). */
  enabled: boolean;
  onAdjust: (deltaMinutes: number) => void;
};

/**
 * Lets the length of the next phase be changed without opening the settings:
 * the mouse wheel over the timer (Shift for 5 minutes at a time) and the + / -
 * keys, which follow the same rules as the other timer shortcuts.
 */
const useDurationAdjust = ({ enabled, onAdjust }: Options) => {
  const wheelPixels = useRef(0);

  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isKeyTakenElsewhere(event)) return;

      // "+" is Shift+"=" on many layouts, so Shift can't be ruled out here.
      const delta = event.key === '+' || event.key === '=' ? 1 : event.key === '-' || event.key === '_' ? -1 : 0;
      if (delta === 0) return;

      event.preventDefault();
      onAdjust(delta);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, onAdjust]);

  const onWheel = useCallback(
    (event: React.WheelEvent) => {
      if (!enabled) return;

      // Some platforms report a Shift+wheel on the horizontal axis; a plain sideways swipe
      // is not for this (it changes the page).
      wheelPixels.current += event.deltaY || (event.shiftKey ? event.deltaX : 0);
      const steps = Math.trunc(wheelPixels.current / WHEEL_PX_PER_STEP);
      if (steps === 0) return;

      wheelPixels.current -= steps * WHEEL_PX_PER_STEP;
      // Wheel up (negative) lengthens.
      onAdjust(-steps * (event.shiftKey ? SHIFT_MULTIPLIER : 1));
    },
    [enabled, onAdjust]
  );

  return { onWheel };
};

export default useDurationAdjust;
