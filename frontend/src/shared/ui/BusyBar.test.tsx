import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import BusyBar from './BusyBar';

describe('BusyBar', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows what is going on once it takes a noticeable time', () => {
    render(<BusyBar label="Exporting sessions…" />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    act(() => void vi.advanceTimersByTime(200));

    expect(screen.getByRole('status')).toHaveTextContent('Exporting sessions…');
  });

  it('keeps the text while it goes away', () => {
    const { rerender } = render(<BusyBar label="Exporting sessions…" />);
    act(() => void vi.advanceTimersByTime(200));

    rerender(<BusyBar label={null} />);

    expect(screen.getByRole('status')).toHaveTextContent('Exporting sessions…');
    act(() => void vi.advanceTimersByTime(600));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
