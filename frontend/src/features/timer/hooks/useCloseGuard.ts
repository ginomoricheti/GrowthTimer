import { useEffect, useRef } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';

/**
 * Intercepts the window's close request while `shouldConfirm` is true and calls
 * `onBlocked` instead, so the app can ask before throwing work away. While it
 * is false the window closes as usual.
 *
 * Outside Tauri (plain browser, tests) there is no window to guard: it does nothing.
 */
const useCloseGuard = (shouldConfirm: boolean, onBlocked: () => void) => {
  // Read through refs so the listener is registered once, not every second.
  const shouldConfirmRef = useRef(shouldConfirm);
  const onBlockedRef = useRef(onBlocked);
  useEffect(() => {
    shouldConfirmRef.current = shouldConfirm;
    onBlockedRef.current = onBlocked;
  });

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let cancelled = false;

    try {
      void getCurrentWindow()
        .onCloseRequested((event) => {
          if (shouldConfirmRef.current) {
            event.preventDefault();
            onBlockedRef.current();
          }
        })
        .then((stop) => {
          if (cancelled) stop();
          else unlisten = stop;
        })
        .catch(() => {});
    } catch {
      // No Tauri window available.
    }

    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);
};

/** Closes the window for real (the close request would otherwise be intercepted again). */
export const closeWindow = () => getCurrentWindow().destroy();

export default useCloseGuard;
