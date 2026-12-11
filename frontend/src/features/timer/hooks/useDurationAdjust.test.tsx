import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, renderHook } from '@testing-library/react';
import useDurationAdjust, { adjustedMinutes } from './useDurationAdjust';

const limits = { min: 1, max: 120 };

const press = (key: string, init: KeyboardEventInit = {}, target: EventTarget = window) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));

describe('adjustedMinutes', () => {
  it('moves by the delta and stays inside the limits', () => {
    expect(adjustedMinutes(50, 1, limits)).toBe(51);
    expect(adjustedMinutes(50, -5, limits)).toBe(45);
    expect(adjustedMinutes(119, 5, limits)).toBe(120);
    expect(adjustedMinutes(120, 1, limits)).toBe(120);
    expect(adjustedMinutes(3, -5, limits)).toBe(1);
    expect(adjustedMinutes(1, -1, limits)).toBe(1);
  });
});

describe('useDurationAdjust', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  describe('keys', () => {
    it.each([
      ['+', 1],
      ['=', 1],
      ['-', -1],
      ['_', -1],
    ])('%s changes the length by %i', (key, delta) => {
      const onAdjust = vi.fn();
      renderHook(() => useDurationAdjust({ enabled: true, onAdjust }));

      press(key);

      expect(onAdjust).toHaveBeenCalledWith(delta);
    });

    it('does nothing when disabled (the phase is running)', () => {
      const onAdjust = vi.fn();
      renderHook(() => useDurationAdjust({ enabled: false, onAdjust }));

      press('+');
      press('-');

      expect(onAdjust).not.toHaveBeenCalled();
    });

    it('ignores other keys and keys with Ctrl, Alt or Meta (browser zoom, shortcuts)', () => {
      const onAdjust = vi.fn();
      renderHook(() => useDurationAdjust({ enabled: true, onAdjust }));

      press('a');
      press('+', { ctrlKey: true });
      press('-', { metaKey: true });
      press('=', { altKey: true });

      expect(onAdjust).not.toHaveBeenCalled();
    });

    it.each([
      ['an input', 'input'],
      ['a text area', 'textarea'],
      ['a focused button', 'button'],
    ])('ignores the keys while typing in or focusing %s', (_name, tag) => {
      const onAdjust = vi.fn();
      renderHook(() => useDurationAdjust({ enabled: true, onAdjust }));

      press('+', {}, document.body.appendChild(document.createElement(tag)));

      expect(onAdjust).not.toHaveBeenCalled();
    });

    it('ignores the keys while a dialog is open', () => {
      const dialog = document.createElement('div');
      dialog.setAttribute('role', 'dialog');
      document.body.appendChild(dialog);
      const onAdjust = vi.fn();
      renderHook(() => useDurationAdjust({ enabled: true, onAdjust }));

      press('+');

      expect(onAdjust).not.toHaveBeenCalled();
    });
  });

  describe('wheel', () => {
    const Target = ({ enabled, onAdjust }: { enabled: boolean; onAdjust: (delta: number) => void }) => {
      const { onWheel } = useDurationAdjust({ enabled, onAdjust });
      return <div data-testid="timer" onWheel={onWheel} />;
    };
    const wheel = (el: HTMLElement, init: WheelEventInit) => fireEvent.wheel(el, init);

    it('lengthens on wheel up and shortens on wheel down, one minute per notch', () => {
      const onAdjust = vi.fn();
      const { getByTestId } = render(<Target enabled onAdjust={onAdjust} />);

      wheel(getByTestId('timer'), { deltaY: -100 });
      wheel(getByTestId('timer'), { deltaY: 100 });

      expect(onAdjust.mock.calls).toEqual([[1], [-1]]);
    });

    it('moves five minutes at a time with Shift', () => {
      const onAdjust = vi.fn();
      const { getByTestId } = render(<Target enabled onAdjust={onAdjust} />);

      wheel(getByTestId('timer'), { deltaY: -100, shiftKey: true });

      expect(onAdjust).toHaveBeenCalledWith(5);
    });

    it('accepts a Shift+wheel that arrives on the horizontal axis', () => {
      const onAdjust = vi.fn();
      const { getByTestId } = render(<Target enabled onAdjust={onAdjust} />);

      wheel(getByTestId('timer'), { deltaX: 100, shiftKey: true });

      expect(onAdjust).toHaveBeenCalledWith(-5);
    });

    it('waits for a full notch, so a trackpad swipe does not race through the range', () => {
      const onAdjust = vi.fn();
      const { getByTestId } = render(<Target enabled onAdjust={onAdjust} />);

      for (let i = 0; i < 9; i++) wheel(getByTestId('timer'), { deltaY: -10 });
      expect(onAdjust).not.toHaveBeenCalled();

      wheel(getByTestId('timer'), { deltaY: -10 });
      expect(onAdjust).toHaveBeenCalledTimes(1);
      expect(onAdjust).toHaveBeenCalledWith(1);
    });

    it('does nothing when disabled', () => {
      const onAdjust = vi.fn();
      const { getByTestId } = render(<Target enabled={false} onAdjust={onAdjust} />);

      wheel(getByTestId('timer'), { deltaY: -100 });

      expect(onAdjust).not.toHaveBeenCalled();
    });
  });
});
