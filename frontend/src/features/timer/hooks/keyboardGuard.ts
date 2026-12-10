/** Elements where a key press means something else (typing, activating a control). */
const OWN_KEYS = 'input, textarea, select, button, a, [contenteditable="true"]';

/**
 * True when a key press must not drive the timer: the user is typing, is on a
 * focused control, or has a dialog open. Shared by every timer shortcut.
 */
export const isKeyTakenElsewhere = (event: KeyboardEvent): boolean =>
  (event.target instanceof Element && event.target.closest(OWN_KEYS) !== null) ||
  document.querySelector('[role="dialog"]') !== null;
