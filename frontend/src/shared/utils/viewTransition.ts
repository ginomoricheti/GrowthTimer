import { flushSync } from 'react-dom';

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { finished: Promise<unknown> };
};

/**
 * Runs a state update inside a browser view transition, so elements sharing a
 * `view-transition-name` morph between the old and the new layout. Without
 * support (or with reduced motion) the update just happens.
 * Resolves when the animation is over.
 */
export const withViewTransition = async (update: () => void): Promise<void> => {
  const doc = document as ViewTransitionDocument;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  if (!doc.startViewTransition || reducedMotion) {
    update();
    return;
  }

  try {
    await doc.startViewTransition(() => flushSync(update)).finished;
  } catch {
    // A skipped or interrupted transition still applied the update.
  }
};
