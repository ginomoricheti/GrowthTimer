import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'react-toastify';
import EditGoalPopup from './EditGoalPopup';
import type { GoalGet, ProjectGet } from '@/shared/types';

vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const goal = (id: number, title: string, targetMinutes: number, completedMinutes = 0): GoalGet => ({
  id,
  title,
  targetMinutes,
  completedMinutes,
  isCompleted: false,
  createdAt: '',
  updatedAt: '',
});
const project = (id: number, name: string, goals: GoalGet[]): ProjectGet => ({
  id,
  name,
  idCategory: 1,
  categoryName: 'Studies',
  archived: false,
  goals,
  totalTimeMinutes: 0,
});

const state = vi.hoisted(() => ({ projects: [] as ProjectGet[] }));
const updateGoal = vi.hoisted(() => vi.fn());
vi.mock('@/shared/context/AppDataContext', () => ({
  useProjects: () => ({ projects: state.projects }),
  useGoals: () => ({ updateGoal }),
}));

const setup = () => {
  const onClose = vi.fn();
  render(<EditGoalPopup isOpen onClose={onClose} />);
  return { onClose };
};
const save = () => screen.getByRole('button', { name: 'Save' });

describe('EditGoalPopup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.projects = [
      project(1, 'Java', [goal(10, 'Master Java', 600, 90)]),
      project(2, 'Guitar', [goal(20, 'Master Java', 120)]), // same title, other project
    ];
    updateGoal.mockResolvedValue(undefined);
  });

  it('lists goals with their project, so equal titles can be told apart', async () => {
    setup();

    await screen.findByRole('dialog', { name: 'Edit Goal' });

    expect(screen.getByRole('option', { name: 'Java - Master Java' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Guitar - Master Java' })).toBeInTheDocument();
  });

  it('shows the goal as it is, with its progress, and cannot be saved unchanged', async () => {
    setup();
    await screen.findByRole('dialog');

    expect(screen.getByLabelText('Title')).toHaveValue('Master Java');
    expect(screen.getByLabelText('Estimate (hours)')).toHaveValue(10);
    expect(screen.getByText(/Done so far: 1\.5 h/)).toBeInTheDocument();
    expect(save()).toBeDisabled();
  });

  it('saves a new title and a target given in hours, as minutes', async () => {
    const { onClose } = setup();
    await screen.findByRole('dialog');

    await userEvent.clear(screen.getByLabelText('Title'));
    await userEvent.type(screen.getByLabelText('Title'), 'Java expert');
    await userEvent.clear(screen.getByLabelText('Estimate (hours)'));
    await userEvent.type(screen.getByLabelText('Estimate (hours)'), '1.5');
    await userEvent.click(save());

    await waitFor(() => expect(updateGoal).toHaveBeenCalledWith({ id: 10, title: 'Java expert', targetMinutes: 90, dueDate: null }));
    expect(toast.success).toHaveBeenCalledWith('Goal updated.');
    expect(onClose).toHaveBeenCalled();
  });

  it('shows the deadline, and saves a new one, changed or removed', async () => {
    state.projects = [project(1, 'Java', [{ ...goal(10, 'Master Java', 600, 90), dueDate: '2099-01-31' }])];
    setup();
    await screen.findByRole('dialog');
    const due = screen.getByLabelText('Due date (optional)');
    expect(due).toHaveValue('2099-01-31');
    expect(save()).toBeDisabled();

    fireEvent.change(due, { target: { value: '2099-02-15' } });
    await userEvent.click(save());
    await waitFor(() =>
      expect(updateGoal).toHaveBeenLastCalledWith({ id: 10, title: 'Master Java', targetMinutes: 600, dueDate: '2099-02-15' })
    );
  });

  it('removes the deadline when the date is cleared', async () => {
    state.projects = [project(1, 'Java', [{ ...goal(10, 'Master Java', 600, 90), dueDate: '2099-01-31' }])];
    setup();
    await screen.findByRole('dialog');

    fireEvent.change(screen.getByLabelText('Due date (optional)'), { target: { value: '' } });
    await userEvent.click(save());

    await waitFor(() =>
      expect(updateGoal).toHaveBeenLastCalledWith({ id: 10, title: 'Master Java', targetMinutes: 600, dueDate: null })
    );
  });

  it('will not save an empty title or a target of zero', async () => {
    setup();
    await screen.findByRole('dialog');

    await userEvent.clear(screen.getByLabelText('Title'));
    expect(save()).toBeDisabled();

    await userEvent.type(screen.getByLabelText('Title'), 'Ok');
    await userEvent.clear(screen.getByLabelText('Estimate (hours)'));
    await userEvent.type(screen.getByLabelText('Estimate (hours)'), '0');
    expect(save()).toBeDisabled();
  });

  it('loads the values of another goal when it is chosen', async () => {
    setup();
    await screen.findByRole('dialog');

    await userEvent.selectOptions(screen.getByLabelText('Goal'), '20');

    expect(screen.getByLabelText('Estimate (hours)')).toHaveValue(2);
  });

  it('stays open with the error when saving fails', async () => {
    updateGoal.mockRejectedValue({ kind: 'validation', message: 'That goal no longer exists.' });
    const { onClose } = setup();
    await screen.findByRole('dialog');
    await userEvent.type(screen.getByLabelText('Title'), '!');

    await userEvent.click(save());

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('That goal no longer exists.'));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('says so when there are no goals', async () => {
    state.projects = [project(1, 'Java', [])];
    setup();

    expect(await screen.findByText('There are no goals to edit yet.')).toBeInTheDocument();
  });
});
