import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import GoalProgress from './GoalProgress';
import type { GoalGet, GoalPace, ProjectGet } from '@/shared/types';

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

  describe('goals with a deadline', () => {
    const pace = (overrides: Partial<GoalPace>): GoalPace => ({
      status: 'behind',
      daysLeft: 10,
      remainingMinutes: 600,
      requiredMinutesPerDay: 60,
      last7DaysMinutes: 330,
      behindMinutes: 90,
      ...overrides,
    });
    const withDue = (dueDate: string, p: GoalPace) => ({ ...goal(1, 'Exam', 1000, 400), dueDate, pace: p });
    const show = (g: GoalGet) => render(<GoalProgress projects={[project(1, 'Java', [g])]} />);

    it('says how many days are left and what the pace needs, when behind', () => {
      show(withDue('2099-12-20', pace({})));

      expect(screen.getByText(/due Dec 20 \(10 days left\)/)).toHaveTextContent('needs 1h/day, 1h 30m behind this week');
    });

    it('says so when the pace is on track', () => {
      show(withDue('2099-12-20', pace({ status: 'onTrack', behindMinutes: 0 })));

      expect(screen.getByText(/needs 1h\/day, on track/)).toHaveAttribute('data-status', 'onTrack');
    });

    it('says a goal is due today and how much is left once overdue', () => {
      const { unmount } = show(withDue('2099-12-20', pace({ daysLeft: 1, requiredMinutesPerDay: 600 })));
      expect(screen.getByText(/due today/)).toBeInTheDocument();
      unmount();

      show(withDue('2020-01-05', pace({ status: 'overdue', daysLeft: 0, requiredMinutesPerDay: 0 })));
      expect(screen.getByText(/was due Jan 5/)).toHaveTextContent('10h still to go');
    });

    it('shows nothing extra for a goal without a deadline', () => {
      show(goal(1, 'Exam', 1000, 400));

      expect(screen.queryByText(/due /)).not.toBeInTheDocument();
    });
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
