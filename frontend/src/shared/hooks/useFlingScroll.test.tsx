import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import useFlingScroll from './useFlingScroll';

const SCROLL_WIDTH = 1000;
const CLIENT_WIDTH = 400;

const List = ({ onItemClick = () => {} }: { onItemClick?: () => void }) => {
  const ref = useFlingScroll();
  return (
    <div ref={ref} data-testid="list">
      <button onClick={onItemClick}>item</button>
    </div>
  );
};

/** jsdom has no layout: give the list a width, and a scrollLeft that stays within it like a browser's. */
const withLayout = (list: HTMLElement, scrollLeft = 0) => {
  let position = scrollLeft;
  Object.defineProperty(list, 'scrollWidth', { value: SCROLL_WIDTH, configurable: true });
  Object.defineProperty(list, 'clientWidth', { value: CLIENT_WIDTH, configurable: true });
  Object.defineProperty(list, 'scrollLeft', {
    configurable: true,
    get: () => position,
    set: (value: number) => {
      position = Math.min(Math.max(value, 0), SCROLL_WIDTH - CLIENT_WIDTH);
    },
  });
};

const drag = (list: HTMLElement, from: number, to: number) => {
  fireEvent.mouseDown(list, { button: 0, clientX: from });
  fireEvent.mouseMove(window, { clientX: to });
};

describe('useFlingScroll', () => {
  beforeEach(() => {
    vi.spyOn(performance, 'now').mockReturnValue(0);
  });
  afterEach(() => vi.restoreAllMocks());

  it('scrolls the list opposite to the drag', () => {
    render(<List />);
    const list = screen.getByTestId('list');
    withLayout(list, 100);

    drag(list, 200, 150); // pulled 50px to the left

    expect(list.scrollLeft).toBe(150);
    expect(list.dataset.dragging).toBe('true');
  });

  it('does nothing when the whole list fits', () => {
    render(<List />);
    const list = screen.getByTestId('list');
    withLayout(list);
    Object.defineProperty(list, 'scrollWidth', { value: CLIENT_WIDTH });

    drag(list, 200, 100);

    expect(list.scrollLeft).toBe(0);
    expect(list.dataset.dragging).toBeUndefined();
  });

  it('ignores any button but the main one', () => {
    render(<List />);
    const list = screen.getByTestId('list');
    withLayout(list);

    fireEvent.mouseDown(list, { button: 2, clientX: 200 });
    fireEvent.mouseMove(window, { clientX: 100 });

    expect(list.scrollLeft).toBe(0);
  });

  it('stretches the content past an end instead of scrolling, and lets it go back on release', () => {
    render(<List />);
    const list = screen.getByTestId('list');
    withLayout(list, 0);

    drag(list, 100, 180); // pulling the start of the list further right than it can go

    expect(list.scrollLeft).toBe(0);
    const pull = parseFloat(list.style.getPropertyValue('--pull'));
    expect(pull).toBeGreaterThan(0);
    expect(pull).toBeLessThan(80);

    fireEvent.mouseUp(window);

    expect(list.style.getPropertyValue('--pull')).toBe('0px');
    expect(list.dataset.dragging).toBeUndefined();
  });

  it('stops following the pointer once released', () => {
    render(<List />);
    const list = screen.getByTestId('list');
    withLayout(list, 300);

    drag(list, 200, 190);
    fireEvent.mouseUp(window);
    fireEvent.mouseMove(window, { clientX: 100 });

    expect(list.scrollLeft).toBe(310);
  });

  it('keeps going after a quick flick, then settles', () => {
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
    vi.stubGlobal('cancelAnimationFrame', () => {});

    render(<List />);
    const list = screen.getByTestId('list');
    withLayout(list, 400);

    fireEvent.mouseDown(list, { button: 0, clientX: 300 });
    now = 10;
    fireEvent.mouseMove(window, { clientX: 260 }); // 4 px/ms
    now = 20;
    fireEvent.mouseMove(window, { clientX: 220 });
    const afterDrag = list.scrollLeft;
    fireEvent.mouseUp(window);

    let t = 20;
    while (frames.length > 0 && t < 5000) {
      t += 16;
      now = t;
      frames.shift()!(t);
    }

    expect(list.scrollLeft).toBeGreaterThan(afterDrag); // it carried on
    expect(frames).toHaveLength(0); // and came to rest
    expect(list.dataset.dragging).toBeUndefined();
    vi.unstubAllGlobals();
  });

  it('does not turn a drag into a click on the item under the pointer', () => {
    const onItemClick = vi.fn();
    render(<List onItemClick={onItemClick} />);
    const list = screen.getByTestId('list');
    withLayout(list, 100);

    drag(list, 200, 120);
    fireEvent.mouseUp(window);
    fireEvent.click(screen.getByRole('button', { name: 'item' }));

    expect(onItemClick).not.toHaveBeenCalled();
  });

  it('still lets a plain click through', () => {
    const onItemClick = vi.fn();
    render(<List onItemClick={onItemClick} />);
    const list = screen.getByTestId('list');
    withLayout(list, 100);

    fireEvent.mouseDown(list, { button: 0, clientX: 200 });
    fireEvent.mouseMove(window, { clientX: 198 }); // a tremor, not a drag
    fireEvent.mouseUp(window);
    fireEvent.click(screen.getByRole('button', { name: 'item' }));

    expect(onItemClick).toHaveBeenCalledTimes(1);
  });
});
