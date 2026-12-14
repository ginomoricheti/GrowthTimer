import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import useSwipeNavigation from './useSwipeNavigation';

const onSwipeLeft = vi.fn();
const onSwipeRight = vi.fn();

const Page = () => {
  useSwipeNavigation({ onSwipeLeft, onSwipeRight });
  return <div data-testid="page" />;
};

const swipe = (target: Element | Window, deltaX: number, deltaY = 0) => fireEvent.wheel(target, { deltaX, deltaY });

describe('useSwipeNavigation', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    onSwipeLeft.mockClear();
    onSwipeRight.mockClear();
  });
  afterEach(() => vi.useRealTimers());

  it('turns the page once the fingers have travelled far enough', () => {
    render(<Page />);

    swipe(window, 25);
    expect(onSwipeLeft).not.toHaveBeenCalled();
    swipe(window, 25);
    swipe(window, 25);

    expect(onSwipeLeft).toHaveBeenCalledTimes(1);
  });

  it('goes the other way on the opposite swipe', () => {
    render(<Page />);

    swipe(window, -100);

    expect(onSwipeRight).toHaveBeenCalledTimes(1);
    expect(onSwipeLeft).not.toHaveBeenCalled();
  });

  it('counts the momentum after the fingers lift as the same swipe', () => {
    render(<Page />);

    swipe(window, 100);
    for (let i = 0; i < 10; i++) {
      act(() => void vi.advanceTimersByTime(50));
      swipe(window, 40);
    }

    expect(onSwipeLeft).toHaveBeenCalledTimes(1);
  });

  it('is ready again after a pause', () => {
    render(<Page />);

    swipe(window, 100);
    act(() => void vi.advanceTimersByTime(300));
    swipe(window, 100);

    expect(onSwipeLeft).toHaveBeenCalledTimes(2);
  });

  it('ignores mostly vertical scrolling', () => {
    render(<Page />);

    swipe(window, 90, 200);

    expect(onSwipeLeft).not.toHaveBeenCalled();
  });

  it('still counts a swipe that drifts a little up or down', () => {
    render(<Page />);

    for (let i = 0; i < 4; i++) swipe(window, -30, 15);

    expect(onSwipeRight).toHaveBeenCalledTimes(1);
  });

  it('does not take a diagonal drag for a swipe', () => {
    render(<Page />);

    for (let i = 0; i < 4; i++) swipe(window, 30, 28);

    expect(onSwipeLeft).not.toHaveBeenCalled();
  });

  it('leaves the swipe to a marked list that can still scroll that way', () => {
    const { getByTestId } = render(<Page />);
    const list = getByTestId('page');
    list.dataset.swipeScroll = '';
    Object.defineProperty(list, 'scrollWidth', { value: 500 });
    Object.defineProperty(list, 'clientWidth', { value: 200 });

    swipe(list, 120);
    expect(onSwipeLeft).not.toHaveBeenCalled();

    // At its start it has nowhere to go to the right, so the page takes the swipe.
    swipe(list, -120);
    expect(onSwipeRight).toHaveBeenCalledTimes(1);
  });

  it('does not let any other box with spare width swallow the swipe', () => {
    const { getByTestId } = render(<Page />);
    const box = getByTestId('page');
    box.style.overflowX = 'auto';
    Object.defineProperty(box, 'scrollWidth', { value: 500 });
    Object.defineProperty(box, 'clientWidth', { value: 200 });

    swipe(box, 120);

    expect(onSwipeLeft).toHaveBeenCalledTimes(1);
  });

  it('does nothing while a dialog is open', () => {
    render(
      <>
        <Page />
        <div role="dialog" />
      </>
    );

    swipe(window, 120);

    expect(onSwipeLeft).not.toHaveBeenCalled();
  });
});
