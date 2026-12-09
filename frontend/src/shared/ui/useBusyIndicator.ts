import { useEffect, useRef, useState } from 'react';

type Options = {
  /** Work that finishes sooner than this shows no indicator at all. */
  delayMs?: number;
  /** Once shown, it stays at least this long, so it reads as work done instead of a flicker. */
  minVisibleMs?: number;
};

/** Whether a busy indicator should be on screen for work that is `active`. */
export const useBusyIndicator = (active: boolean, { delayMs = 150, minVisibleMs = 500 }: Options = {}): boolean => {
  const [visible, setVisible] = useState(false);
  const shownAt = useRef(0);

  useEffect(() => {
    if (active) {
      if (visible) return;
      const show = setTimeout(() => {
        shownAt.current = Date.now();
        setVisible(true);
      }, delayMs);
      return () => clearTimeout(show);
    }

    if (!visible) return;
    const hide = setTimeout(() => setVisible(false), Math.max(0, minVisibleMs - (Date.now() - shownAt.current)));
    return () => clearTimeout(hide);
  }, [active, visible, delayMs, minVisibleMs]);

  return visible;
};
