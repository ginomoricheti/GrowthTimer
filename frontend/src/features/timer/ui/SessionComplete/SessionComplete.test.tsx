import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import SessionComplete from './SessionComplete';
import { buildCompletion } from '@/shared/utils/sessionCompletion';

const plain = buildCompletion({ minutes: 50, projectName: 'Java', goal: null });
const withGoal = buildCompletion({
  minutes: 30,
  projectName: 'Java',
  goal: { title: 'Spring', completedMinutes: 90, targetMinutes: 600 },
});
const reachedMark = buildCompletion({
  minutes: 60,
  projectName: 'Java',
  goal: { title: 'Spring', completedMinutes: 90, targetMinutes: 600 },
});
const finished = buildCompletion({
  minutes: 60,
  projectName: 'Java',
  goal: { title: 'Spring', completedMinutes: 540, targetMinutes: 600 },
});

/** A little over the time it takes to sink out. */
const EXIT = 400;

describe('SessionComplete', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('renders in <body>, outside the transformed page slider', () => {
    const { container } = render(<SessionComplete completion={plain} onDismiss={() => {}} />);

    expect(container).toBeEmptyDOMElement();
    expect(screen.getByRole('status').parentElement).toBe(document.body);
  });

  it('confirms the session without a goal, quietly', () => {
    render(<SessionComplete completion={plain} onDismiss={() => {}} />);

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Session saved');
    expect(status).toHaveTextContent('50m on Java');
    expect(status).not.toHaveAttribute('data-milestone');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('shows how far the linked goal is and what is left', () => {
    render(<SessionComplete completion={withGoal} onDismiss={() => {}} />);

    expect(screen.getByRole('progressbar', { name: 'Spring progress' })).toHaveAttribute('aria-valuenow', '20');
    expect(screen.getByRole('status')).toHaveTextContent('Spring: 20% · 8h to go');
  });

  it('marks a progress milestone', () => {
    render(<SessionComplete completion={reachedMark} onDismiss={() => {}} />);

    expect(screen.getByRole('status')).toHaveAttribute('data-milestone', 'progress');
    expect(screen.getByRole('status')).toHaveTextContent('25% of your goal');
  });

  it('celebrates a completed goal', () => {
    render(<SessionComplete completion={finished} onDismiss={() => {}} />);

    expect(screen.getByRole('status')).toHaveAttribute('data-milestone', 'goal-completed');
    expect(screen.getByRole('status')).toHaveTextContent('Goal completed!');
    expect(screen.getByRole('status')).toHaveTextContent('done');
  });

  it('goes away by itself, and later when it is a milestone', () => {
    const onDismiss = vi.fn();
    const { unmount } = render(<SessionComplete completion={plain} onDismiss={onDismiss} />);

    act(() => void vi.advanceTimersByTime(5900));
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(200));
    expect(screen.getByRole('status').className).toMatch(/leaving/); // sinking, not gone yet
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(EXIT));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    unmount();

    const onMilestoneDismiss = vi.fn();
    render(<SessionComplete completion={finished} onDismiss={onMilestoneDismiss} />);
    act(() => void vi.advanceTimersByTime(6100));
    expect(onMilestoneDismiss).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(3000));
    act(() => void vi.advanceTimersByTime(EXIT));
    expect(onMilestoneDismiss).toHaveBeenCalledTimes(1);
  });

  it('stays while the pointer is over it', () => {
    const onDismiss = vi.fn();
    render(<SessionComplete completion={plain} onDismiss={onDismiss} />);

    fireEvent.mouseEnter(screen.getByRole('status'));
    act(() => void vi.advanceTimersByTime(20_000));
    expect(onDismiss).not.toHaveBeenCalled();

    fireEvent.mouseLeave(screen.getByRole('status'));
    act(() => void vi.advanceTimersByTime(6100));
    act(() => void vi.advanceTimersByTime(EXIT));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('can be dismissed, and sinks out before it is taken away', () => {
    const onDismiss = vi.fn();
    render(<SessionComplete completion={plain} onDismiss={onDismiss} />);

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.getByRole('status').className).toMatch(/leaving/);
    expect(onDismiss).not.toHaveBeenCalled();

    act(() => void vi.advanceTimersByTime(EXIT));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
