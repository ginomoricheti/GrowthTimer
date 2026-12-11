import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PomodoroPage from './PomodoroPage';

// The page only arranges the two views; what they hold has its own tests.
vi.mock('@/features/timer/ui/CountdownTimer/CountdownTimer', () => ({
  default: () => <button type="button">timer control</button>,
}));
vi.mock('@/features/graphs/Graphs', () => ({ Graphs: () => <button type="button">chart control</button> }));
vi.mock('@/features/graphs/GraphsSkeleton', () => ({ default: () => null }));
vi.mock('@/features/sidebar/ui/CustomSidebar/CustomSidebar', () => ({ default: () => null }));
vi.mock('@/features/slider/ui/Card/Card', () => ({ default: () => <button type="button">card control</button> }));
vi.mock('@/features/slider/ui/Card/CardSkeleton', () => ({ default: () => null }));
vi.mock('@/features/slider/ui/ProjectDetail/ProjectDetail', () => ({ default: () => null }));
vi.mock('@/shared/ui/LoadStatus', () => ({ default: () => null }));
vi.mock('@/shared/ui/BusyBar', () => ({ default: () => null }));
vi.mock('@/shared/context/AppDataContext', () => ({
  useProjects: () => ({ activeProjects: [{ id: 1 }], projects: [{ id: 1 }] }),
  usePomodoros: () => ({ pomodoros: [] }),
  useReports: () => ({ summary: {}, loading: false, refreshing: false }),
}));

const inertPages = () => [...document.querySelectorAll('[inert]')];

describe('PomodoroPage', () => {
  it('lets Tab reach only the view that is on screen', async () => {
    render(<PomodoroPage />);

    // The summary view is off screen: nothing in it can take focus, so Tab can't scroll it into view.
    expect(inertPages()).toHaveLength(1);
    expect(inertPages()[0]).toContainElement(screen.getByText('chart control'));
    expect(inertPages()[0]).not.toContainElement(screen.getByText('timer control'));

    await userEvent.click(screen.getByRole('button', { name: 'Show summary' }));

    expect(inertPages()).toHaveLength(1);
    expect(inertPages()[0]).toContainElement(screen.getByText('timer control'));
  });

  it("moves focus to the other view's button when the view changes, so keyboard users keep their place", async () => {
    render(<PomodoroPage />);
    expect(document.body).toHaveFocus(); // nothing is focused just because the page loaded

    await userEvent.click(screen.getByRole('button', { name: 'Show summary' }));
    expect(screen.getByRole('button', { name: 'Back to the timer' })).toHaveFocus();

    await userEvent.click(screen.getByRole('button', { name: 'Back to the timer' }));
    expect(screen.getByRole('button', { name: 'Show summary' })).toHaveFocus();
  });
});
