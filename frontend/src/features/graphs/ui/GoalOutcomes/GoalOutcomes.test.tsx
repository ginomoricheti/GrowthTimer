import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import GoalOutcomes from './GoalOutcomes';
import type { GoalGet, GoalOutcome, ProjectGet } from '@/shared/types';

let nextId = 1;
const goal = (target: number, done: number, outcome: GoalOutcome): GoalGet => ({
  id: nextId++, title: 'Goal', targetMinutes: target, completedMinutes: done, isCompleted: done >= target, createdAt: '', updatedAt: '', outcome,
});
const project = (goals: GoalGet[]): ProjectGet => ({
  id: 1, name: 'Databases', idCategory: 1, categoryName: 'Studies', archived: false, totalTimeMinutes: 0, goals,
});

const inCategory = (idCategory: number, categoryName: string, goals: GoalGet[]): ProjectGet => ({
  ...project(goals), id: idCategory, idCategory, categoryName,
});

describe('GoalOutcomes', () => {
  it('explains how to get the numbers while there are too few closed goals', () => {
    render(<GoalOutcomes projects={[project([goal(60, 50, 'achieved')])]} />);

    expect(screen.getByText(/After 3 closed goals/)).toBeInTheDocument();
  });

  it('shows how many goals were achieved and how the time compared with the estimate', () => {
    render(
      <GoalOutcomes
        projects={[project([goal(1800, 1620, 'achieved'), goal(600, 300, 'achieved'), goal(600, 900, 'missed')])]}
      />
    );

    // Every closed goal is of one category: its row would only repeat the first one.
    expect(screen.getByText('2 of 3 achieved · on target')).toBeInTheDocument();
    expect(screen.getByText('47h for 50h estimated')).toBeInTheDocument();
    expect(screen.queryByText('Studies')).not.toBeInTheDocument();
  });

  it('breaks the goals down by category once there is more than one with enough of them', () => {
    const three = () => [goal(100, 100, 'achieved'), goal(100, 150, 'missed'), goal(100, 100, 'achieved')];
    render(<GoalOutcomes projects={[inCategory(1, 'Studies', three()), inCategory(2, 'Work', three())]} />);

    expect(screen.getByText('All goals')).toBeInTheDocument();
    expect(screen.getByText('Studies')).toBeInTheDocument();
    expect(screen.getByText('Work')).toBeInTheDocument();
  });
});
