import { useEffect, useRef, type RefObject } from 'react';

/**
 * Calls `onChange` with an element's scroll progress, at most once per frame. `compute` maps the
 * element's rect and the viewport height to 0..1 (see scroll.ts) and must be a stable function.
 */
export const useScrollProgress = (
  ref: RefObject<HTMLElement | null>,
  compute: (top: number, height: number, viewport: number) => number,
  onChange: (progress: number) => void,
) => {
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const { top, height } = element.getBoundingClientRect();
      latest.current(compute(top, height, window.innerHeight));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ref, compute]);
};
