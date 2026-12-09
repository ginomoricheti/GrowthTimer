/**
 * Remembers where the last button was clicked, so a dialog can open out of it
 * (and keep the spatial context) instead of appearing from nowhere.
 */
type Origin = { x: number; y: number; at: number };

/** A dialog that opens later than this after a click was not opened by it. */
const MAX_AGE_MS = 1500;

const TRIGGERS = 'button, a, [role="button"], [role="menuitem"]';

let last: Origin | null = null;
let installed = false;

export const rememberTrigger = (target: EventTarget | null, now: number = Date.now()) => {
  const trigger = target instanceof Element ? target.closest(TRIGGERS) : null;
  if (!trigger) return;
  const box = trigger.getBoundingClientRect();
  last = { x: box.left + box.width / 2, y: box.top + box.height / 2, at: now };
};

/** Starts following clicks (also the keyboard ones: they fire `click` too). Idempotent. */
export const trackTriggers = () => {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  document.addEventListener('click', (event) => rememberTrigger(event.target), true);
};

export const recentTrigger = (now: number = Date.now()): { x: number; y: number } | null =>
  last && now - last.at <= MAX_AGE_MS ? { x: last.x, y: last.y } : null;

/**
 * Sets the CSS variables `anchored-in` (index.css) animates from: the offset
 * between the trigger and the middle of the panel's centring container.
 */
export const anchorPanel = (panel: HTMLElement, now: number = Date.now()) => {
  const origin = recentTrigger(now);
  if (!origin) {
    panel.style.setProperty('--from-x', '0px');
    panel.style.setProperty('--from-y', '0px');
    panel.style.setProperty('--from-scale', '0.96');
    return;
  }
  const host = (panel.parentElement ?? panel).getBoundingClientRect();
  panel.style.setProperty('--from-x', `${origin.x - (host.left + host.width / 2)}px`);
  panel.style.setProperty('--from-y', `${origin.y - (host.top + host.height / 2)}px`);
  panel.style.setProperty('--from-scale', '0.2');
};
