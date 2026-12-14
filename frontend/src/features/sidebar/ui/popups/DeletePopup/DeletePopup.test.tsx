import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DeletePopup from './DeletePopup';
import type { GoalGet, ProjectGet } from '@/shared/types';

vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const goal: GoalGet = {
  id: 10,
  title: 'Master Java',
  targetMinutes: 600,
  completedMinutes: 0,
  isCompleted: false,
  createdAt: '',
  updatedAt: '',
};
const projects: ProjectGet[] = [
  { id: 1, name: 'Java', idCategory: 1, categoryName: 'Studies', archived: false, goals: [goal], totalTimeMinutes: 0 },
];

const deleteProject = vi.hoisted(() => vi.fn());
const deleteGoal = vi.hoisted(() => vi.fn());
vi.mock('@/shared/context/AppDataContext', () => ({
  useProjects: () => ({ projects, deleteProject }),
  useGoals: () => ({ goals: [goal], deleteGoal }),
}));

const choose = async (type: 'project' | 'goal', optionName: string) => {
  render(<DeletePopup isOpen onClose={vi.fn()} type={type} />);
  await screen.findByRole('dialog', { name: type === 'goal' ? 'Delete Goal' : 'Delete Project' });
  await userEvent.selectOptions(screen.getByRole('combobox'), optionName);
  await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
};

describe('DeletePopup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    deleteProject.mockResolvedValue(undefined);
    deleteGoal.mockResolvedValue(undefined);
  });

  it('warns that deleting a project takes its goals and sessions with it, before doing anything', async () => {
    await choose('project', 'Java');

    const confirm = await screen.findByRole('dialog', { name: 'Delete this project?' });
    expect(confirm).toHaveTextContent('also deletes its goals and ALL of its recorded sessions');
    expect(confirm).toHaveTextContent('Archiving the project instead keeps your history');
    expect(deleteProject).not.toHaveBeenCalled();
  });

  it('deletes the project only after the confirmation', async () => {
    await choose('project', 'Java');

    await userEvent.click(await screen.findByRole('button', { name: 'Delete project' }));

    await waitFor(() => expect(deleteProject).toHaveBeenCalledWith(1));
  });

  it('keeps everything when the user backs out of the confirmation', async () => {
    await choose('project', 'Java');
    const confirm = await screen.findByRole('dialog', { name: 'Delete this project?' });

    await userEvent.click(within(confirm).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Delete this project?' })).not.toBeInTheDocument());
    expect(deleteProject).not.toHaveBeenCalled();
  });

  it('says that deleting a goal keeps its sessions', async () => {
    await choose('goal', 'Master Java');

    const confirm = await screen.findByRole('dialog', { name: 'Delete this goal?' });
    expect(confirm).toHaveTextContent('keeps its sessions');

    await userEvent.click(screen.getByRole('button', { name: 'Delete goal' }));
    await waitFor(() => expect(deleteGoal).toHaveBeenCalledWith(10));
  });
});
