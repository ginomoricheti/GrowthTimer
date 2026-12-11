import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CreateGoalPopup from './CreateGoalPopup';
import { toLocalDateStr } from '@/shared/utils/date';

vi.mock('react-toastify', () => ({ toast: { error: vi.fn() } }));

const createGoal = vi.hoisted(() => vi.fn());
vi.mock('@/shared/context/AppDataContext', () => ({
  useGoals: () => ({ createGoal }),
  useProjects: () => ({ activeProjects: [{ id: 1, name: 'Java' }] }),
}));

const fill = async () => {
  await userEvent.type(screen.getByLabelText('Title'), 'Pass the exam');
  fireEvent.change(screen.getByLabelText('Target Hours'), { target: { value: '10' } });
};

describe('CreateGoalPopup', () => {
  beforeEach(() => {
    createGoal.mockReset().mockResolvedValue(undefined);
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
