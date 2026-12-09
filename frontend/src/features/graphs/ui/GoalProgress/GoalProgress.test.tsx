import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import GoalProgress from './GoalProgress';
import type { GoalGet, ProjectGet } from '@/shared/types';

const goal = (id: number, title: string, targetMinutes: number, completedMinutes: number, isCompleted = false): GoalGet => ({
  id, title, targetMinutes, completedMinutes, isCompleted, createdAt: '', updatedAt: '',
});
const project = (id: number, name: string, goals: GoalGet[], archived = false): ProjectGet => ({
  id, name, idCategory: 1, categoryName: 'C', archived, color: '#111111', goals, totalTimeMinutes: 0,
});

describe('GoalProgress', () => {
  it('lists open goals, the closest to done first, with their percent', () => {
    render(
      <GoalProgress
        projects={[project(1, 'Java', [goal(1, 'Basics', 100, 25), goal(2, 'Spring', 100, 80), goal(3, 'Done', 100, 100, true)])]}
      />
    );

    const bars = screen.getAllByRole('progressbar');
    expect(bars.map((bar) => bar.getAttribute('aria-valuenow'))).toEqual(['80', '25']);
    expect(screen.getByRole('progressbar', { name: 'Spring, Java' })).toBeInTheDocument();
    expect(screen.queryByText('Done')).not.toBeInTheDocument();
  });

  it('skips archived projects and goals without a target', () => {
    render(<GoalProgress projects={[project(1, 'Old', [goal(1, 'Hidden', 100, 10)], true), project(2, 'New', [goal(2, 'NoTarget', 0, 0)])]} />);
    expect(screen.getByText(/No goals in progress/)).toBeInTheDocument();
  });

  it('shows at most `limit` goals', () => {
    const goals = [1, 2, 3, 4].map((i) => goal(i, `G${i}`, 100, i * 10));
    render(<GoalProgress projects={[project(1, 'Java', goals)]} limit={2} />);
    expect(screen.getAllByRole('progressbar')).toHaveLength(2);
  });
});
