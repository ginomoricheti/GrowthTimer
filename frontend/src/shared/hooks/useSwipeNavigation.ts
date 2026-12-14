import { useEffect, useRef } from 'react';

/** How far (in wheel pixels) the fingers have to travel sideways before it counts. */
const SWIPE_DISTANCE_PX = 60;
/** Sideways travel must beat vertical travel by this much: a diagonal drag is a scroll. */
const SIDEWAYS_DOMINANCE = 1.5;
/** A trackpad keeps sending events while the fingers' momentum fades; this much quiet ends a swipe. */
const QUIET_MS = 180;

type Options = {
  /** The fingers moved from the right edge toward the left (the content goes left). */
  onSwipeLeft: () => void;
  /** The fingers moved from the left edge toward the right. */
  onSwipeRight: () => void;
};

/**
 * Whether the swipe belongs to a list that scrolls sideways by itself and can still move that
 * way. Only lists that say so (`data-swipe-scroll`) count: any other box with a few spare pixels
 * would swallow the page swipe.
 */
const claimedByList = (target: EventTarget | null, deltaX: number) => {
  const list = target instanceof Element ? target.closest<HTMLElement>('[data-swipe-scroll]') : null;
  if (!list) return false;
  const room = deltaX > 0 ? list.scrollWidth - list.clientWidth - list.scrollLeft : list.scrollLeft;
  return room > 1;
};

/**
 * Two-finger swipes on a trackpad (sideways wheel events) turn the page: one swipe, one change,
 * however long the momentum lasts. The whole gesture is added up, so a slightly diagonal swipe
 * still counts; mostly vertical ones, swipes over a list that can still scroll that way, and
 * anything while a dialog is open are left alone.
 */
const useSwipeNavigation = ({ onSwipeLeft, onSwipeRight }: Options) => {
  const handlers = useRef({ onSwipeLeft, onSwipeRight });
  useEffect(() => {
    handlers.current = { onSwipeLeft, onSwipeRight };
  });

  useEffect(() => {
    let sideways = 0;
    let vertical = 0;
    let spent = false; // this swipe already changed the page
    let quiet: ReturnType<typeof setTimeout> | undefined;

    const onWheel = (event: WheelEvent) => {
      if (event.deltaX === 0) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (claimedByList(event.target, event.deltaX)) return;

      clearTimeout(quiet);
      quiet = setTimeout(() => {
        sideways = 0;
        vertical = 0;
        spent = false;
      }, QUIET_MS);
      if (spent) return;

      sideways += event.deltaX;
      vertical += event.deltaY;
      if (Math.abs(sideways) < SWIPE_DISTANCE_PX) return;
      if (Math.abs(sideways) < SIDEWAYS_DOMINANCE * Math.abs(vertical)) return;

      spent = true;
      if (sideways > 0) handlers.current.onSwipeLeft();
      else handlers.current.onSwipeRight();
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.removeEventListener('wheel', onWheel);
      clearTimeout(quiet);
    };
  }, []);
};

export default useSwipeNavigation;
