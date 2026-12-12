import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'react-toastify';
import EndSessionPopup from './EndSessionPopup';
import type { GoalGet, ProjectGet, TaskGet } from '@/shared/types';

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
  { id: 1, name: 'Java', idCategory: 4, categoryName: 'Studies', archived: false, goals: [goal(10, '1000 hours')], totalTimeMinutes: 0 },
  { id: 2, name: 'Guitar', idCategory: 5, categoryName: 'Hobbies', archived: false, goals: [goal(20, 'Learn a song')], totalTimeMinutes: 0 },
];
const tasks: TaskGet[] = [{ id: 2, name: 'Study', totalTimeMinutes: 0 }];

vi.mock('react-toastify', () => ({ toast: { error: vi.fn() } }));

const createTask = vi.hoisted(() => vi.fn());
const thoughts = vi.hoisted(() => ({ open: [] as { id: number; text: string; date: string }[], setStatus: vi.fn() }));
vi.mock('@/shared/context/AppDataContext', () => ({
  useProjects: () => ({ projects, activeProjects: projects }),
  useTasks: () => ({ tasks, createTask }),
  useThoughts: () => ({ thoughts: thoughts.open, setThoughtStatus: thoughts.setStatus }),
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

const renderPopup = (isOpen = true, estimate: { workedMinutes?: number; estimatedMinutes?: number } = {}) => {
  const onConfirm = vi.fn();
  const onClose = vi.fn();
  const ui = (open: boolean) => (
    <EndSessionPopup isOpen={open} onClose={onClose} onConfirm={onConfirm} {...estimate} />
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

  it('stays disabled until a project and a task are chosen', async () => {
    renderPopup();

    await pick('Projects: Java');
    expect(confirmButton()).toBeDisabled(); // task still missing

    await pick('Task: Study');
    expect(confirmButton()).toBeEnabled();
  });

  it('has no area of work to choose: the category comes from the project', () => {
    renderPopup();

    expect(screen.queryByText(/Area of work/)).not.toBeInTheDocument();
  });

  it('saves a session without a goal', async () => {
    const { onConfirm, onClose } = renderPopup();

    await pick('Projects: Java');
    await pick('Task: Study');
    await userEvent.click(confirmButton());

    expect(onConfirm).toHaveBeenCalledWith({ project: projects[0], goal: null, task: 2, note: '' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('confirms with the selected values and closes', async () => {
    const { onConfirm, onClose } = renderPopup();

    await pick('Projects: Java');
    await pick('Goal (optional): 1000 hours');
    await pick('Task: Study');
    await userEvent.click(confirmButton());

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith({
      project: projects[0],
      goal: projects[0].goals![0],
      task: 2,
      note: '',
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  describe('note', () => {
    const noteField = () => screen.getByLabelText(/What did you get done/);

    it('is optional: the session can be confirmed without it', async () => {
      renderPopup();

      await pick('Projects: Java');
      await pick('Task: Study');

      expect(noteField()).toHaveValue('');
      expect(confirmButton()).toBeEnabled();
    });

    it('is sent trimmed with the session', async () => {
      const { onConfirm } = renderPopup();
      await pick('Projects: Java');
      await pick('Task: Study');

      await userEvent.type(noteField(), '  Wrote the parser  ');
      await userEvent.click(confirmButton());

      expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ note: 'Wrote the parser' }));
    });

    it('can be confirmed with Enter from the field', async () => {
      const { onConfirm } = renderPopup();
      await pick('Projects: Java');
      await pick('Task: Study');

      await userEvent.type(noteField(), 'Done{Enter}');

      expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ note: 'Done' }));
    });

    it('Enter does nothing while the project or task is missing', async () => {
      const { onConfirm } = renderPopup();

      await userEvent.type(noteField(), 'Done{Enter}');

      expect(onConfirm).not.toHaveBeenCalled();
    });

    it('stops at the backend limit', () => {
      renderPopup();

      expect(noteField()).toHaveAttribute('maxlength', '280');
    });

    it('starts empty again the next time it opens', async () => {
      const { rerenderWith } = renderPopup();
      await userEvent.type(noteField(), 'Left over');

      rerenderWith(false);
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      rerenderWith(true);

      expect(await screen.findByLabelText(/What did you get done/)).toHaveValue('');
    });
  });

  it('creates a typed task and uses its real id, never the -1 placeholder', async () => {
    createTask.mockResolvedValueOnce({ id: 9, name: 'Writing', totalTimeMinutes: 0 });
    const { onConfirm } = renderPopup();

    await pick('Task: create Writing');
    await pick('Projects: Java');
    await pick('Goal (optional): 1000 hours');
    await userEvent.click(confirmButton());

    expect(createTask).toHaveBeenCalledWith({ name: 'Writing' });
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ task: 9 }));
  });

  it('does not select anything when the task could not be created', async () => {
    createTask.mockRejectedValueOnce({ kind: 'validation', message: 'Task name cannot be empty.' });
    renderPopup();
    await pick('Projects: Java');
    await pick('Goal (optional): 1000 hours');

    await pick('Task: create Writing');

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Task name cannot be empty.'));
    expect(confirmButton()).toBeDisabled();
  });

  it('stays open and shows the error when saving fails, so the user can retry', async () => {
    const { onConfirm, onClose } = renderPopup();
    onConfirm.mockRejectedValueOnce({ kind: 'database', message: 'disk I/O error' });
    await pick('Projects: Java');
    await pick('Goal (optional): 1000 hours');
    await pick('Task: Study');

    await userEvent.click(confirmButton());

    expect(toast.error).toHaveBeenCalledWith('disk I/O error');
    expect(onClose).not.toHaveBeenCalled();
    expect(confirmButton()).toBeEnabled(); // selection kept, retry possible
  });

  it('drops the chosen goal when another project is selected', async () => {
    const { onConfirm } = renderPopup();
    await pick('Projects: Java');
    await pick('Goal (optional): 1000 hours');
    await pick('Task: Study');

    await pick('Projects: Guitar');
    await userEvent.click(confirmButton());

    expect(onConfirm).toHaveBeenCalledWith({ project: projects[1], goal: null, task: 2, note: '' });
  });

  it('forgets the selection when it is closed and opened again', async () => {
    const { rerenderWith } = renderPopup();
    await pick('Projects: Java');
    await pick('Goal (optional): 1000 hours');
    await pick('Task: Study');

    rerenderWith(false);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Confirm' })).not.toBeInTheDocument());
    rerenderWith(true);

    expect(await screen.findByRole('button', { name: 'Confirm' })).toBeDisabled();
    // The previous task is gone too: a project alone is not enough.
    await pick('Projects: Java');
    expect(confirmButton()).toBeDisabled();
  });
});

describe('EndSessionPopup thought review', () => {
  beforeEach(() => {
    thoughts.open = [{ id: 1, text: 'reply to Ana', date: '2026-12-12 10:00:00' }];
    thoughts.setStatus.mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => {
    thoughts.open = [];
  });

  it('lists the parked thoughts and resolves one without closing the popup', async () => {
    const { onClose } = renderPopup();

    expect(screen.getByText('reply to Ana')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Mark as done: reply to Ana' }));

    expect(thoughts.setStatus).toHaveBeenCalledWith(1, 'done');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('lets a thought go', async () => {
    renderPopup();

    await userEvent.click(screen.getByRole('button', { name: 'Let go of: reply to Ana' }));

    expect(thoughts.setStatus).toHaveBeenCalledWith(1, 'dropped');
  });

  it('shows nothing when there is nothing parked', () => {
    thoughts.open = [];
    renderPopup();

    expect(screen.queryByText('Parked thoughts')).not.toBeInTheDocument();
  });
});

describe('EndSessionPopup estimate', () => {
  it('sets what was expected beside what was worked', () => {
    renderPopup(true, { workedMinutes: 45, estimatedMinutes: 30 });

    expect(screen.getByText('You expected 30m and worked 45m.')).toBeInTheDocument();
  });

  it('says nothing when there was no estimate', () => {
    renderPopup(true, { workedMinutes: 45 });

    expect(screen.queryByText(/You expected/)).not.toBeInTheDocument();
  });
});
