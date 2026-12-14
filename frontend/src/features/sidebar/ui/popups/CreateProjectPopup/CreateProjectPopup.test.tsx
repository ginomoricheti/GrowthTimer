import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CreateProjectPopup from './CreateProjectPopup';

vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const createProject = vi.hoisted(() => vi.fn());
const catalog = vi.hoisted(() => ({
  intelligences: [
    { id: 1, key: 'linguistic', name: 'Linguistic', color: '#6366F1' },
    { id: 2, key: 'logical_mathematical', name: 'Logical-mathematical', color: '#3B82F6' },
    { id: 4, key: 'musical', name: 'Musical', color: '#F59E0B' },
  ],
  categoryDefaults: [
    { idCategory: 1, weights: [{ idIntelligence: 2, weight: 60 }, { idIntelligence: 1, weight: 40 }] },
    { idCategory: 2, weights: [{ idIntelligence: 4, weight: 100 }] },
  ],
}));
vi.mock('@/shared/context/AppDataContext', () => ({
  useProjects: () => ({ createProject }),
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
  render(<CreateProjectPopup isOpen onClose={onClose} />);
  return { onClose };
};
const confirm = () => screen.getByRole('button', { name: 'Confirm' });

describe('CreateProjectPopup intelligences', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createProject.mockResolvedValue({ id: 1 });
  });

  it('starts from the defaults of the chosen category and follows it while untouched', async () => {
    setup();
    await screen.findByRole('dialog');
    expect(screen.getByRole('slider', { name: 'Logical-mathematical weight' })).toHaveValue('60');

    await userEvent.selectOptions(screen.getByLabelText('Category'), '2');

    expect(screen.getByRole('slider', { name: 'Musical weight' })).toHaveValue('100');
    expect(screen.queryByRole('slider', { name: 'Logical-mathematical weight' })).not.toBeInTheDocument();
  });

  it('keeps what the user edited when the category changes', async () => {
    setup();
    await screen.findByRole('dialog');
    fireEvent.change(screen.getByRole('slider', { name: 'Logical-mathematical weight' }), { target: { value: '90' } });

    await userEvent.selectOptions(screen.getByLabelText('Category'), '2');

    expect(screen.getByRole('slider', { name: 'Logical-mathematical weight' })).toHaveValue('90');
    expect(screen.getByRole('button', { name: 'Use Hobbies defaults' })).toBeInTheDocument();
  });

  it('sends the weights along with the project', async () => {
    const { onClose } = setup();
    await screen.findByRole('dialog');
    await userEvent.type(screen.getByLabelText('Project Name'), 'Rust');
    fireEvent.change(screen.getByRole('slider', { name: 'Logical-mathematical weight' }), { target: { value: '70' } });

    await userEvent.click(confirm());

    await waitFor(() =>
      expect(createProject).toHaveBeenCalledWith({
        name: 'Rust',
        idCategory: 1,
        color: '#3b82f6',
        intelligences: [
          { idIntelligence: 2, weight: 70 },
          { idIntelligence: 1, weight: 30 },
        ],
      })
    );
    expect(onClose).toHaveBeenCalled();
  });
});
