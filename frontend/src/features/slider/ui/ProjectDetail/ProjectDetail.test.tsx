import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProjectDetail from './ProjectDetail';
import type { GoalGet, ProjectGet } from '@/shared/types';

const goal = (id: number, title: string, completedMinutes: number, targetMinutes: number): GoalGet => ({
  id,
  title,
  targetMinutes,
  completedMinutes,
  isCompleted: completedMinutes >= targetMinutes,
  createdAt: '',
  updatedAt: '',
});

const project: ProjectGet = {
  id: 1,
  name: 'Java',
  idCategory: 1,
  categoryName: 'Studies',
  archived: false,
  totalTimeMinutes: 300,
  goals: [goal(1, 'Basics', 120, 120), goal(2, 'Spring', 90, 600)],
};

describe('ProjectDetail', () => {
  it('shows the project and the progress of each goal', () => {
    render(<ProjectDetail project={project} onClose={() => {}} />);

    expect(screen.getByRole('dialog', { name: 'Java details' })).toBeInTheDocument();
    expect(screen.getByText(/Studies · 5h in total/)).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Basics progress' })).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByRole('progressbar', { name: 'Spring progress' })).toHaveAttribute('aria-valuenow', '15');
  });

  it('marks the goal being worked on and the finished one', () => {
    render(<ProjectDetail project={project} onClose={() => {}} />);

    const spring = screen.getByRole('progressbar', { name: 'Spring progress' }).closest('li')!;
    const basics = screen.getByRole('progressbar', { name: 'Basics progress' }).closest('li')!;
    expect(within(spring).getByText('Active')).toBeInTheDocument();
    expect(within(basics).getByText('Done')).toBeInTheDocument();
  });

  it('shows where the time went, including the time that had no goal', () => {
    render(<ProjectDetail project={project} onClose={() => {}} />);

    const allocation = screen.getByRole('region', { name: 'Where the time went' });
    expect(within(allocation).getByText('Basics')).toBeInTheDocument();
    expect(within(allocation).getByText('2h · 40%')).toBeInTheDocument();
    expect(within(allocation).getByText('Spring')).toBeInTheDocument();
    expect(within(allocation).getByText('No goal')).toBeInTheDocument();
    // Spring (90m) and what had no goal (300 - 120 - 90 = 90m) are the same size.
    expect(within(allocation).getAllByText('1h 30m · 30%')).toHaveLength(2);
  });

  it('says so when there is nothing yet', () => {
    render(<ProjectDetail project={{ ...project, goals: [], totalTimeMinutes: 0 }} onClose={() => {}} />);

    expect(screen.getByText('No goals yet.')).toBeInTheDocument();
    expect(screen.getByText('No sessions yet.')).toBeInTheDocument();
  });

  it('closes with the button and with Escape, and starts with focus on the close button', async () => {
    const onClose = vi.fn();
    render(<ProjectDetail project={project} onClose={onClose} />);

    expect(screen.getByRole('button', { name: 'Close details' })).toHaveFocus();

    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole('button', { name: 'Close details' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('carries the view-transition name that links it to its card', () => {
    render(<ProjectDetail project={project} onClose={() => {}} viewTransitionName="project-card" />);
    expect(screen.getByRole('dialog')).toHaveStyle({ viewTransitionName: 'project-card' });
  });
});
