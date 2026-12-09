import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
  intelligences: [{ idIntelligence: 2, weight: 60 }, { idIntelligence: 1, weight: 40 }],
  goals: [],
  totalTimeMinutes: 0,
  ...extra,
});

const catalog = vi.hoisted(() => ({
  intelligences: [
    { id: 1, key: 'linguistic', name: 'Linguistic', color: '#6366F1' },
    { id: 2, key: 'logical_mathematical', name: 'Logical-mathematical', color: '#3B82F6' },
    { id: 3, key: 'intrapersonal', name: 'Intrapersonal', color: '#8B5CF6' },
    { id: 4, key: 'musical', name: 'Musical', color: '#F59E0B' },
  ],
  categoryDefaults: [
    { idCategory: 1, weights: [{ idIntelligence: 2, weight: 60 }, { idIntelligence: 1, weight: 40 }] },
    { idCategory: 2, weights: [{ idIntelligence: 4, weight: 100 }] },
  ],
}));
const state = vi.hoisted(() => ({ projects: [] as ProjectGet[] }));
const updateProject = vi.hoisted(() => vi.fn());
const setProjectArchived = vi.hoisted(() => vi.fn());
vi.mock('@/shared/context/AppDataContext', () => ({
  useProjects: () => ({ projects: state.projects, updateProject, setProjectArchived }),
  useIntelligenceCatalog: () => catalog,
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

  it('shows the project weights and saves them only when they change', async () => {
    setup();
    await screen.findByRole('dialog');
    expect(screen.getByRole('slider', { name: 'Logical-mathematical weight' })).toHaveValue('60');
    expect(save()).toBeDisabled();

    fireEvent.change(screen.getByRole('slider', { name: 'Logical-mathematical weight' }), { target: { value: '80' } });
    expect(screen.getByRole('slider', { name: 'Linguistic weight' })).toHaveValue('20');
    await userEvent.click(save());

    await waitFor(() =>
      expect(updateProject).toHaveBeenCalledWith({
        id: 1,
        name: 'Java',
        idCategory: 1,
        color: '#3b82f6',
        intelligences: [
          { idIntelligence: 2, weight: 80 },
          { idIntelligence: 1, weight: 20 },
        ],
      })
    );
  });

  it('keeps the weights when only the category changes, and offers the new defaults', async () => {
    setup();
    await screen.findByRole('dialog');

    await userEvent.selectOptions(screen.getByLabelText('Category'), '2');
    expect(screen.getByRole('slider', { name: 'Logical-mathematical weight' })).toHaveValue('60');
    await userEvent.click(screen.getByRole('button', { name: 'Use Hobbies defaults' }));

    expect(screen.getByRole('slider', { name: 'Musical weight' })).toBeInTheDocument();
    await userEvent.click(save());
    await waitFor(() =>
      expect(updateProject).toHaveBeenCalledWith(
        expect.objectContaining({ idCategory: 2, intelligences: [{ idIntelligence: 4, weight: 100 }] })
      )
    );
  });

  it('says so when there is nothing to edit', async () => {
    state.projects = [];
    setup();

    expect(await screen.findByText('There are no projects to edit yet.')).toBeInTheDocument();
  });
});
