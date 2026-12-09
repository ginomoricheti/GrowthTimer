import { useCallback, useEffect, useRef } from 'react';
import { decayedSpeed, elasticPull, flingSpeed, MIN_FLING_SPEED, smoothedSpeed } from './scrollPhysics';

/** Moving less than this while the button is down is still a click, not a drag. */
const DRAG_THRESHOLD_PX = 5;

/**
 * Lets a horizontally scrolling list be dragged with the mouse like on a
 * touch screen: it keeps moving after release (fling) and gives way elastically
 * at its ends. Touch and trackpads already do this natively, so only the mouse
 * is handled. Scroll snapping (CSS) is paused while dragging and takes over
 * again when the movement ends. While dragging, the list's children are shifted
 * through the `--pull` custom property (`translate: var(--pull)`).
 *
 * Returns a ref callback for the scroll container.
 */
const useFlingScroll = () => {
  const cleanup = useRef<(() => void) | null>(null);

  useEffect(() => () => cleanup.current?.(), []);

  return useCallback((list: HTMLElement | null) => {
    cleanup.current?.();
    cleanup.current = null;
    if (!list) return;

    let frame = 0;
    let dragging = false;
    let moved = 0;
    let lastX = 0;
    let lastTime = 0;
    let speed = 0; // px/ms, positive = content moving right
    let rawPull = 0;

    const setPull = (px: number) => list.style.setProperty('--pull', `${px}px`);
    const setDragging = (on: boolean) => {
      if (on) list.dataset.dragging = 'true';
      else delete list.dataset.dragging;
    };
    const maxScroll = () => list.scrollWidth - list.clientWidth;

    const endMovement = () => {
      setDragging(false);
      setPull(0); // springs back through the CSS transition on the children
      rawPull = 0;
    };

    const fling = () => {
      const initialSpeed = flingSpeed(speed);
      let previous = performance.now();
      let released = 0;
      const step = (now: number) => {
        const dt = now - previous;
        previous = now;
        released += dt;
        const current = decayedSpeed(initialSpeed, released);
        const before = list.scrollLeft;
        list.scrollLeft = before - current * dt;
        const hitEdge = list.scrollLeft === before; // the browser clamped it
        if (Math.abs(current) < MIN_FLING_SPEED || hitEdge) {
          endMovement();
          return;
        }
        frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };

    const onMouseMove = (event: MouseEvent) => {
      const dx = event.clientX - lastX;
      const now = performance.now();
      moved += Math.abs(dx);
      if (moved < DRAG_THRESHOLD_PX) return;

      setDragging(true);
      speed = smoothedSpeed(speed, dx, now - lastTime);
      lastX = event.clientX;
      lastTime = now;

      if (rawPull !== 0) {
        // Stretched past an end: moving back first gives the stretch up, then scrolling resumes.
        const next = rawPull + dx;
        rawPull = Math.sign(next) === Math.sign(rawPull) ? next : 0;
        setPull(elasticPull(rawPull));
        return;
      }

      const target = list.scrollLeft - dx;
      const limit = maxScroll();
      if (target < 0 || target > limit) {
        // Past an end: the list stays put and the content stretches.
        list.scrollLeft = Math.min(Math.max(target, 0), limit);
        rawPull = dx;
        setPull(elasticPull(rawPull));
      } else {
        list.scrollLeft = target;
      }
    };

    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      if (!dragging) return;
      dragging = false;

      if (rawPull !== 0 || Math.abs(speed) < MIN_FLING_SPEED) endMovement();
      else fling();
    };

    // A drag must not end as a click on whatever is under the pointer.
    const onClickCapture = (event: MouseEvent) => {
      if (moved >= DRAG_THRESHOLD_PX) {
        event.stopPropagation();
        event.preventDefault();
        moved = 0;
      }
    };

    const onMouseDown = (event: MouseEvent) => {
      if (event.button !== 0 || maxScroll() <= 0) return;
      cancelAnimationFrame(frame);
      dragging = true;
      moved = 0;
      speed = 0;
      rawPull = 0;
      lastX = event.clientX;
      lastTime = performance.now();
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    };

    list.addEventListener('mousedown', onMouseDown);
    list.addEventListener('click', onClickCapture, true);
    cleanup.current = () => {
      cancelAnimationFrame(frame);
      list.removeEventListener('mousedown', onMouseDown);
      list.removeEventListener('click', onClickCapture, true);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      endMovement();
    };
  }, []);
};

export default useFlingScroll;
