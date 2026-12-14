/**
 * A dialog opened from a bubble hands focus back to it when it closes, and focus inside a bubble
 * keeps it open. Call this after such a dialog closes so the bubble closes with it.
 */
const releaseBubbleFocus = () => {
  setTimeout(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.closest('[data-floating-bubble]')) active.blur();
  }, 50);
};

export default releaseBubbleFocus;
