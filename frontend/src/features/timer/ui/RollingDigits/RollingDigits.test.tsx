import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import RollingDigits from './RollingDigits';

const digitsOf = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>('[data-digit]')).map((el) => Number(el.dataset.digit));

const offsetsOf = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>('[data-digit] > span')).map((el) => el.style.transform);

describe('RollingDigits', () => {
  it('pads the value to the minimum length', () => {
    const { container } = render(<RollingDigits value={7} />);
    expect(digitsOf(container)).toEqual([0, 7]);
  });

  it('shows more digits than the minimum when needed', () => {
    const { container } = render(<RollingDigits value={125} />);
    expect(digitsOf(container)).toEqual([1, 2, 5]);
  });

  it('slides each strip to its digit', () => {
    const { container } = render(<RollingDigits value={42} />);
    expect(offsetsOf(container)).toEqual(['translateY(-4em)', 'translateY(-2em)']);
  });

  it('keeps the same strips between ticks, so they can animate instead of remounting', () => {
    const { container, rerender } = render(<RollingDigits value={59} />);
    const before = Array.from(container.querySelectorAll('[data-digit]'));

    rerender(<RollingDigits value={58} />);

    const after = Array.from(container.querySelectorAll('[data-digit]'));
    expect(after).toEqual(before);
    expect(digitsOf(container)).toEqual([5, 8]);
  });

  it('is hidden from screen readers (the timer announces itself)', () => {
    const { container } = render(<RollingDigits value={12} />);
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('never shows negative numbers', () => {
    const { container } = render(<RollingDigits value={-3} />);
    expect(digitsOf(container)).toEqual([0, 0]);
  });
});
