import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'react-toastify';
import EndSessionPopup from './EndSessionPopup';
import type { CategoryGet, GoalGet, ProjectGet, TaskGet } from '@/shared/types';

const goal = (id: number, title: string): GoalGet => ({
  id,
  title,
  targetMinutes: 60,
  completedMinutes: 0,
  isCompleted: false,
  createdAt: '',
  updatedAt: '',
});

const projects: ProjectGet[] = [
  { id: 1, name: 'Java', categoryName: 'Studies', goals: [goal(10, '1000 hours')], pomodoroRecords: [], totalTimeMinutes: 0 },
  { id: 2, name: 'Guitar', categoryName: 'Hobbies', goals: [goal(20, 'Learn a song')], pomodoroRecords: [], totalTimeMinutes: 0 },
];
const categories: CategoryGet[] = [{ id: 4, name: 'Studies', color: '#fff', totalTimeMinutes: 0 }];
const tasks: TaskGet[] = [{ id: 2, name: 'Study', totalTimeMinutes: 0 }];

vi.mock('react-toastify', () => ({ toast: { error: vi.fn() } }));

const createTask = vi.hoisted(() => vi.fn());
vi.mock('@/shared/context/AppDataContext', () => ({
  useProjects: () => ({ projects }),
  useTasks: () => ({ createTask }),
}));

// react-select is heavy to drive in jsdom; the popup logic only needs "pick an option".
vi.mock('../Selector/SelectorCreatable', () => ({
  default: ({ label, items, mapItem, onChange, creatable = true }: {
    label: string;
    items: Array<{ id: number; name?: string; title?: string }>;
    mapItem?: (item: unknown) => { value: number; label: string };
    onChange: (id: number, createdLabel?: string) => void;
    creatable?: boolean;
  }) => (
    <div>
      {creatable && (
        // What the real selector does when the user types a new option and presses Enter.
        <button type="button" onClick={() => onChange(-1, 'Writing')}>
          {`${label}: create Writing`}
        </button>
      )}
      {items.map(item => {
        const option = mapItem ? mapItem(item) : { value: item.id, label: item.name ?? '' };
        return (
          <button key={option.value} type="button" onClick={() => onChange(option.value)}>
            {`${label}: ${option.label}`}
          </button>
        );
      })}
    </div>
  ),
}));

const renderPopup = (isOpen = true) => {
  const onConfirm = vi.fn();
  const onClose = vi.fn();
  const ui = (open: boolean) => (
    <EndSessionPopup
      isOpen={open}
      onClose={onClose}
      onConfirm={onConfirm}
      projects={projects}
      categories={categories}
      tasks={tasks}
    />
  );
  const view = render(ui(isOpen));
  return { onConfirm, onClose, rerenderWith: (open: boolean) => view.rerender(ui(open)) };
};

const confirmButton = () => screen.getByRole('button', { name: 'Confirm' });
const pick = (name: string) => userEvent.click(screen.getByRole('button', { name }));

describe('EndSessionPopup validation', () => {
  it('cannot be confirmed before anything is selected', () => {
    renderPopup();

    expect(confirmButton()).toBeDisabled();
  });

  it('stays disabled until project, goal, area of work and task are all chosen', async () => {
    renderPopup();

    await pick('Projects: Java');
    await pick('Goal: 1000 hours');
    await pick('Task: Study');
    expect(confirmButton()).toBeDisabled(); // area of work still missing

    await pick('Area of work: Studies');
    expect(confirmButton()).toBeEnabled();
  });

  it('confirms with the selected values and closes', async () => {
    const { onConfirm, onClose } = renderPopup();

    await pick('Projects: Java');
    await pick('Goal: 1000 hours');
    await pick('Task: Study');
    await pick('Area of work: Studies');
    await userEvent.click(confirmButton());

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith({
      project: projects[0],
      goal: projects[0].goals![0],
      task: 2,
      categoryId: 4,
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('creates a typed task and uses its real id, never the -1 placeholder', async () => {
    createTask.mockResolvedValueOnce({ id: 9, name: 'Writing', totalTimeMinutes: 0 });
    const { onConfirm } = renderPopup();

    await pick('Task: create Writing');
    await pick('Projects: Java');
    await pick('Goal: 1000 hours');
    await pick('Area of work: Studies');
    await userEvent.click(confirmButton());

    expect(createTask).toHaveBeenCalledWith({ name: 'Writing' });
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ task: 9 }));
  });

  it('does not select anything when the task could not be created', async () => {
    createTask.mockRejectedValueOnce({ kind: 'validation', message: 'Task name cannot be empty.' });
    renderPopup();
    await pick('Projects: Java');
    await pick('Goal: 1000 hours');
    await pick('Area of work: Studies');

    await pick('Task: create Writing');

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Task name cannot be empty.'));
    expect(confirmButton()).toBeDisabled();
  });

  it('stays open and shows the error when saving fails, so the user can retry', async () => {
    const { onConfirm, onClose } = renderPopup();
    onConfirm.mockRejectedValueOnce({ kind: 'database', message: 'disk I/O error' });
    await pick('Projects: Java');
    await pick('Goal: 1000 hours');
    await pick('Task: Study');
    await pick('Area of work: Studies');

    await userEvent.click(confirmButton());

    expect(toast.error).toHaveBeenCalledWith('disk I/O error');
    expect(onClose).not.toHaveBeenCalled();
    expect(confirmButton()).toBeEnabled(); // selection kept, retry possible
  });

  it('drops the chosen goal when another project is selected', async () => {
    renderPopup();
    await pick('Projects: Java');
    await pick('Goal: 1000 hours');
    await pick('Task: Study');
    await pick('Area of work: Studies');
    expect(confirmButton()).toBeEnabled();

    await pick('Projects: Guitar');

    expect(confirmButton()).toBeDisabled();
  });

  it('forgets the selection when it is closed and opened again', async () => {
    const { rerenderWith } = renderPopup();
    await pick('Projects: Java');
    await pick('Goal: 1000 hours');
    await pick('Task: Study');
    await pick('Area of work: Studies');

    rerenderWith(false);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Confirm' })).not.toBeInTheDocument());
    rerenderWith(true);

    expect(await screen.findByRole('button', { name: 'Confirm' })).toBeDisabled();
    // The previous area of work is gone too: choosing everything else is not enough.
    await pick('Projects: Java');
    await pick('Goal: 1000 hours');
    await pick('Task: Study');
    expect(confirmButton()).toBeDisabled();
  });
});
