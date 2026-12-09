import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'react-toastify';
import EditProjectPopup from './EditProjectPopup';
import type { ProjectGet } from '@/shared/types';

vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const project = (id: number, name: string, extra: Partial<ProjectGet> = {}): ProjectGet => ({
  id,
  name,
  idCategory: 1,
  categoryName: 'Studies',
  archived: false,
  color: '#3b82f6',
  goals: [],
  totalTimeMinutes: 0,
  ...extra,
});

const state = vi.hoisted(() => ({ projects: [] as ProjectGet[] }));
const updateProject = vi.hoisted(() => vi.fn());
const setProjectArchived = vi.hoisted(() => vi.fn());
vi.mock('@/shared/context/AppDataContext', () => ({
  useProjects: () => ({ projects: state.projects, updateProject, setProjectArchived }),
  useCategories: () => ({
    categories: [
      { id: 1, name: 'Studies', color: '#fff', totalTimeMinutes: 0 },
      { id: 2, name: 'Hobbies', color: '#fff', totalTimeMinutes: 0 },
    ],
  }),
}));

const setup = () => {
  const onClose = vi.fn();
  render(<EditProjectPopup isOpen onClose={onClose} />);
  return { onClose };
};
const save = () => screen.getByRole('button', { name: 'Save' });

describe('EditProjectPopup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.projects = [
      project(1, 'Java'),
      project(2, 'Guitar', { idCategory: 2, color: '#ef4444' }),
      project(3, 'Old project', { archived: true }),
    ];
    updateProject.mockResolvedValue(undefined);
    setProjectArchived.mockResolvedValue(undefined);
  });

  it('lists every project, marking the archived ones, and starts with the first', async () => {
    setup();

    expect(await screen.findByRole('dialog', { name: 'Edit Project' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Old project (archived)' })).toBeInTheDocument();
    expect(screen.getByLabelText('Project')).toHaveValue('1');
    expect(screen.getByLabelText('Project Name')).toHaveValue('Java');
  });

  it('cannot be saved until something changes', async () => {
    setup();
    await screen.findByRole('dialog');
    expect(save()).toBeDisabled();

    await userEvent.type(screen.getByLabelText('Project Name'), '!');
    expect(save()).toBeEnabled();

    await userEvent.clear(screen.getByLabelText('Project Name'));
    expect(save()).toBeDisabled(); // an empty name is not acceptable
  });

  it('saves the new name, category and colour, then closes', async () => {
    const { onClose } = setup();
    await screen.findByRole('dialog');

    await userEvent.clear(screen.getByLabelText('Project Name'));
    await userEvent.type(screen.getByLabelText('Project Name'), 'Rust');
    await userEvent.selectOptions(screen.getByLabelText('Category'), '2');
    await userEvent.click(screen.getByRole('button', { name: 'Use color #10b981' }));
    await userEvent.click(save());

    await waitFor(() =>
      expect(updateProject).toHaveBeenCalledWith({ id: 1, name: 'Rust', idCategory: 2, color: '#10b981' })
    );
    expect(toast.success).toHaveBeenCalledWith('Project updated.');
    expect(onClose).toHaveBeenCalled();
  });

  it('loads the values of another project when it is chosen', async () => {
    setup();
    await screen.findByRole('dialog');

    await userEvent.selectOptions(screen.getByLabelText('Project'), '2');

    expect(screen.getByLabelText('Project Name')).toHaveValue('Guitar');
    expect(screen.getByLabelText('Category')).toHaveValue('2');
    expect(screen.getByRole('button', { name: 'Use color #ef4444' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('archives a project, keeping its data', async () => {
    const { onClose } = setup();
    await screen.findByRole('dialog');

    await userEvent.click(screen.getByRole('button', { name: 'Archive' }));

    await waitFor(() => expect(setProjectArchived).toHaveBeenCalledWith(1, true));
    expect(toast.success).toHaveBeenCalledWith('Project archived.');
    expect(onClose).toHaveBeenCalled();
    expect(updateProject).not.toHaveBeenCalled();
  });

  it('brings an archived project back', async () => {
    setup();
    await screen.findByRole('dialog');
    await userEvent.selectOptions(screen.getByLabelText('Project'), '3');

    await userEvent.click(screen.getByRole('button', { name: 'Unarchive' }));

    await waitFor(() => expect(setProjectArchived).toHaveBeenCalledWith(3, false));
    expect(toast.success).toHaveBeenCalledWith('Project restored.');
  });

  it('stays open with the error when saving fails, keeping what was typed', async () => {
    updateProject.mockRejectedValue({ kind: 'validation', message: 'The category no longer exists.' });
    const { onClose } = setup();
    await screen.findByRole('dialog');
    await userEvent.type(screen.getByLabelText('Project Name'), ' 2');

    await userEvent.click(save());

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('The category no longer exists.'));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Project Name')).toHaveValue('Java 2');
  });

  it('says so when there is nothing to edit', async () => {
    state.projects = [];
    setup();

    expect(await screen.findByText('There are no projects to edit yet.')).toBeInTheDocument();
  });
});
