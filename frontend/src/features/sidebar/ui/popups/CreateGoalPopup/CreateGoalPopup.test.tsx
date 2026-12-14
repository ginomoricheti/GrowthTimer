import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CreateGoalPopup from './CreateGoalPopup';
import { toLocalDateStr } from '@/shared/utils/date';

vi.mock('react-toastify', () => ({ toast: { error: vi.fn() } }));

const createGoal = vi.hoisted(() => vi.fn());
const closedGoal = (id: number) => ({
  id, title: 'Old', targetMinutes: 100, completedMinutes: 80, isCompleted: false, createdAt: '', updatedAt: '', outcome: 'achieved',
});
const data = vi.hoisted(() => ({ projects: [] as unknown[] }));
vi.mock('@/shared/context/AppDataContext', () => ({
  useGoals: () => ({ createGoal }),
  useProjects: () => ({ activeProjects: [{ id: 1, name: 'Java', idCategory: 1 }], projects: data.projects }),
}));

const fill = async () => {
  await userEvent.type(screen.getByLabelText('Title'), 'Pass the exam');
  fireEvent.change(screen.getByLabelText('Estimate (hours)'), { target: { value: '10' } });
};

describe('CreateGoalPopup', () => {
  beforeEach(() => {
    createGoal.mockReset().mockResolvedValue(undefined);
    data.projects = [];
  });

  it('says how past goals compared with their estimate, once there are enough of them', async () => {
    data.projects = [{ id: 1, name: 'Java', idCategory: 1, categoryName: 'Studies', goals: [closedGoal(1), closedGoal(2), closedGoal(3)] }];
    render(<CreateGoalPopup isOpen onClose={vi.fn()} />);

    expect(await screen.findByText('Your closed Studies goals took 0.8× the estimate (3 goals).')).toBeInTheDocument();
  });

  it('says nothing about past goals while there are too few', async () => {
    render(<CreateGoalPopup isOpen onClose={vi.fn()} />);
    await screen.findByRole('dialog');

    expect(screen.queryByText(/Your closed/)).not.toBeInTheDocument();
  });

  it('creates a goal without a deadline by default', async () => {
    render(<CreateGoalPopup isOpen onClose={vi.fn()} />);
    await screen.findByRole('dialog');
    await fill();

    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    await waitFor(() =>
      expect(createGoal).toHaveBeenCalledWith({ title: 'Pass the exam', idProject: 1, targetMinutes: 600, dueDate: undefined })
    );
  });

  it('sends the due date when one is chosen, and does not offer past days', async () => {
    render(<CreateGoalPopup isOpen onClose={vi.fn()} />);
    await screen.findByRole('dialog');
    await fill();
    const due = screen.getByLabelText('Due date (optional)');
    expect(due).toHaveAttribute('min', toLocalDateStr(new Date()));

    fireEvent.change(due, { target: { value: '2099-12-20' } });
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    await waitFor(() =>
      expect(createGoal).toHaveBeenCalledWith({ title: 'Pass the exam', idProject: 1, targetMinutes: 600, dueDate: '2099-12-20' })
    );
  });
});
