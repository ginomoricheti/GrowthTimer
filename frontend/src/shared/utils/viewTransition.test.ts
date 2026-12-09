import { afterEach, describe, expect, it, vi } from 'vitest';
import { withViewTransition } from './viewTransition';

type TransitionDoc = { startViewTransition?: unknown };

afterEach(() => {
  delete (document as TransitionDoc).startViewTransition;
  vi.unstubAllGlobals();
});

describe('withViewTransition', () => {
  it('just runs the update when the browser has no view transitions', async () => {
    const update = vi.fn();
    await withViewTransition(update);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('runs the update inside a view transition and waits for it to finish', async () => {
    let finish!: () => void;
    const finished = new Promise<void>((resolve) => (finish = resolve));
    const start = vi.fn((callback: () => void) => {
      callback();
      return { finished };
    });
    (document as TransitionDoc).startViewTransition = start;
    const update = vi.fn();

    let done = false;
    const result = withViewTransition(update).then(() => (done = true));
    await Promise.resolve();

    expect(start).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledTimes(1);
    expect(done).toBe(false);

    finish();
    await result;
    expect(done).toBe(true);
  });

  it('skips the animation for people who asked for reduced motion', async () => {
    const start = vi.fn();
    (document as TransitionDoc).startViewTransition = start;
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const update = vi.fn();

    await withViewTransition(update);

    expect(start).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('does not fail when the transition is skipped', async () => {
    (document as TransitionDoc).startViewTransition = (callback: () => void) => {
      callback();
      return { finished: Promise.reject(new Error('skipped')) };
    };
    await expect(withViewTransition(() => {})).resolves.toBeUndefined();
  });
});
