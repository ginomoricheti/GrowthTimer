import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import useTimerShortcuts from './useTimerShortcuts';

const controls = () => ({ start: vi.fn(), stop: vi.fn(), reset: vi.fn() });

const press = (code: string, init: KeyboardEventInit = {}, target: EventTarget = window) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true, ...init }));

describe('useTimerShortcuts', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });
  afterEach(() => vi.restoreAllMocks());

  it('Space starts a stopped timer and pauses a running one', () => {
    const idle = controls();
    const { unmount } = renderHook(() => useTimerShortcuts({ isActive: false, ...idle }));
    press('Space');
    expect(idle.start).toHaveBeenCalledTimes(1);
    expect(idle.stop).not.toHaveBeenCalled();
    unmount();

    const running = controls();
    renderHook(() => useTimerShortcuts({ isActive: true, ...running }));
    press('Space');
    expect(running.stop).toHaveBeenCalledTimes(1);
    expect(running.start).not.toHaveBeenCalled();
  });

  it('R resets only when the timer is not running', () => {
    const idle = controls();
    const { unmount } = renderHook(() => useTimerShortcuts({ isActive: false, ...idle }));
    press('KeyR');
    expect(idle.reset).toHaveBeenCalledTimes(1);
    unmount();

    const running = controls();
    renderHook(() => useTimerShortcuts({ isActive: true, ...running }));
    press('KeyR');
    expect(running.reset).not.toHaveBeenCalled();
  });

  it('N goes to the thought field, whether the timer runs or not, and is not typed there', () => {
    for (const isActive of [false, true]) {
      const onCapture = vi.fn();
      const { unmount } = renderHook(() => useTimerShortcuts({ isActive, ...controls(), onCapture }));

      const notPrevented = press('KeyN');

      expect(onCapture).toHaveBeenCalledTimes(1);
      expect(notPrevented).toBe(false);
      unmount();
    }
  });

  it('N is ignored while typing, and does nothing without a field to go to', () => {
    const onCapture = vi.fn();
    const { unmount } = renderHook(() => useTimerShortcuts({ isActive: false, ...controls(), onCapture }));
    press('KeyN', {}, document.body.appendChild(document.createElement('input')));
    expect(onCapture).not.toHaveBeenCalled();
    unmount();

    renderHook(() => useTimerShortcuts({ isActive: false, ...controls() }));
    expect(press('KeyN')).toBe(true);
  });

  it('keeps Space from scrolling the page', () => {
    renderHook(() => useTimerShortcuts({ isActive: false, ...controls() }));

    expect(press('Space')).toBe(false); // dispatchEvent returns false when default was prevented
  });

  it.each([
    ['typing in an input', () => document.body.appendChild(document.createElement('input'))],
    ['a focused button', () => document.body.appendChild(document.createElement('button'))],
    ['a text area', () => document.body.appendChild(document.createElement('textarea'))],
  ])('ignores keys while %s', (_name, makeTarget) => {
    const c = controls();
    renderHook(() => useTimerShortcuts({ isActive: false, ...c }));

    press('Space', {}, makeTarget());
    press('KeyR', {}, makeTarget());

    expect(c.start).not.toHaveBeenCalled();
    expect(c.reset).not.toHaveBeenCalled();
  });

  it('ignores keys while a dialog is open', () => {
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.appendChild(dialog);
    const c = controls();
    renderHook(() => useTimerShortcuts({ isActive: false, ...c }));

    press('Space');
    press('KeyR');

    expect(c.start).not.toHaveBeenCalled();
    expect(c.reset).not.toHaveBeenCalled();
  });

  it('ignores key repeat and shortcuts with modifiers', () => {
    const c = controls();
    renderHook(() => useTimerShortcuts({ isActive: false, ...c }));

    press('Space', { repeat: true });
    press('KeyR', { ctrlKey: true }); // Ctrl+R is the browser's reload
    press('Space', { shiftKey: true });

    expect(c.start).not.toHaveBeenCalled();
    expect(c.reset).not.toHaveBeenCalled();
  });

  it('stops listening after unmount', () => {
    const c = controls();
    const { unmount } = renderHook(() => useTimerShortcuts({ isActive: false, ...c }));
    unmount();

    press('Space');

    expect(c.start).not.toHaveBeenCalled();
  });
});
