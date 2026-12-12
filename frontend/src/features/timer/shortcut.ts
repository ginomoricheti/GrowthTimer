/**
 * The global shortcut that starts and pauses the timer from any app. Written the way the
 * backend reads it (`Ctrl+Alt+P`).
 */

const NAMED_KEYS: Record<string, string> = {
  Space: 'Space',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  Insert: 'Insert',
  Delete: 'Delete',
};

/** The main key of an event as the backend names it, or null for one that cannot be used. */
const keyName = (code: string): string | null => {
  const letter = /^Key([A-Z])$/.exec(code);
  if (letter) return letter[1];
  const digit = /^Digit(\d)$/.exec(code);
  if (digit) return digit[1];
  if (/^F([1-9]|1\d|2[0-4])$/.test(code)) return code;
  return NAMED_KEYS[code] ?? null;
};

/**
 * What a key press says as a shortcut, or null while it is not one yet (only modifiers so
 * far, a key the backend does not know, or no Ctrl, Alt or Cmd: a global shortcut without
 * one would take that key away from every other app).
 */
export const acceleratorFromEvent = (
  event: Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'>
): string | null => {
  const key = keyName(event.code);
  if (!key || !(event.ctrlKey || event.altKey || event.metaKey)) return null;

  return [
    event.ctrlKey && 'Ctrl',
    event.altKey && 'Alt',
    event.shiftKey && 'Shift',
    event.metaKey && 'Super',
    key,
  ]
    .filter(Boolean)
    .join('+');
};
