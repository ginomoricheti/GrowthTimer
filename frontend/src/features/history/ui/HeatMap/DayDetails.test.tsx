import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'react-toastify';
import DayDetails from './DayDetails';
import type { DaySummary } from './aggregate';
import type { GoalGet, ProjectGet, TaskGet } from '@/shared/types';

vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const goal = (id: number, title: string): GoalGet => ({
  id,
  title,
  targetMinutes: 600,
  completedMinutes: 0,
  isCompleted: false,
  createdAt: '',
  updatedAt: '',
});
const project = (id: number, name: string, goals: GoalGet[], archived = false): ProjectGet => ({
  id,
  name,
  idCategory: 1,
  categoryName: 'Studies',
  archived,
  goals,
  totalTimeMinutes: 0,
});
const projects = [
  project(1, 'Java', [goal(10, 'Master Java')]),
  project(2, 'Guitar', [goal(20, 'Learn a song')]),
  project(3, 'Old project', [], true),
];
const tasks: TaskGet[] = [
  { id: 1, name: 'Study', totalTimeMinutes: 0 },
  { id: 2, name: 'Practice', totalTimeMinutes: 0 },
];

const updatePomodoro = vi.hoisted(() => vi.fn());
const deletePomodoro = vi.hoisted(() => vi.fn());
vi.mock('@/shared/context/AppDataContext', () => ({
  useProjects: () => ({ projects }),
  useTasks: () => ({ tasks }),
  usePomodoros: () => ({ updatePomodoro, deletePomodoro }),
}));

const busyDay: DaySummary = {
  date: '2025-08-27',
  minutes: 150,
  projects: [
    { project: 'Java', minutes: 120 },
    { project: 'Guitar', minutes: 30 },
  ],
  entries: [
    { id: 7, at: new Date(2025, 7, 27, 9, 0), minutes: 120, projectId: 1, projectName: 'Java', taskId: 1, taskName: 'Study', goalId: 10, note: 'Finished chapter 3', estimatedMinutes: 90 },
    { id: 8, at: new Date(2025, 7, 27, 18, 0), minutes: 30, projectId: 2, projectName: 'Guitar', taskId: 2, taskName: null, goalId: null, note: null, estimatedMinutes: null },
  ],
  mainProject: 'Java',
};

const emptyDay: DaySummary = { date: '2025-08-28', minutes: 0, projects: [], entries: [], mainProject: null };

describe('DayDetails', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updatePomodoro.mockResolvedValue(undefined);
    deletePomodoro.mockResolvedValue(undefined);
  });

  it('shows nothing while no day is selected', () => {
    render(<DayDetails day={null} onClose={vi.fn()} />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the date, the total, the projects and every session', async () => {
    render(<DayDetails day={busyDay} onClose={vi.fn()} />);

    const dialog = await screen.findByRole('dialog', { name: 'Daily activity' });
    expect(dialog).toHaveTextContent('Wednesday, August 27, 2025');
    expect(dialog).toHaveTextContent('2h 30m');
    const projectList = within(screen.getByRole('heading', { name: 'Projects' }).closest('section')!);
    expect(projectList.getByText('Java').closest('li')).toHaveTextContent('2h');
    expect(projectList.getByText('Guitar').closest('li')).toHaveTextContent('30m');
    const sessions = within(screen.getByRole('heading', { name: 'Sessions' }).closest('section')!);
    expect(sessions.getByText('Study').closest('li')).toHaveTextContent('2h');
    expect(sessions.getByText('—').closest('li')).toHaveTextContent('30m'); // a session without a task
    expect(dialog).toHaveTextContent('Main project: Java');
  });

  it('shows what a session was expected to take next to what it took, only when it was estimated', async () => {
    render(<DayDetails day={busyDay} onClose={vi.fn()} />);

    expect(await screen.findByText('(est. 1h 30m)')).toBeInTheDocument();
    expect(screen.getAllByText(/est\./)).toHaveLength(1);
  });

  it('shows the note under its session', async () => {
    render(<DayDetails day={busyDay} onClose={vi.fn()} />);

    const row = (await screen.findByText('Study')).closest('li')!;

    expect(row).toHaveTextContent('Finished chapter 3');
    expect(screen.getByText('—').closest('li')).not.toHaveTextContent('Finished');
  });

  it('says so when nothing was recorded', async () => {
    render(<DayDetails day={emptyDay} onClose={vi.fn()} />);

    expect(await screen.findByText('No activity recorded')).toBeInTheDocument();
    expect(screen.queryByText('Projects')).not.toBeInTheDocument();
  });

  it('closes from the button and with Escape', async () => {
    const onClose = vi.fn();
    render(<DayDetails day={busyDay} onClose={onClose} />);

    await userEvent.click(await screen.findByRole('button', { name: 'Close' }));
    await userEvent.keyboard('{Escape}');

    expect(onClose).toHaveBeenCalledTimes(2);
  });

  describe('deleting a session', () => {
    const deleteButton = () => screen.getByRole('button', { name: /^Delete session: 2h on Java/ });

    it('asks first and names what is going away', async () => {
      render(<DayDetails day={busyDay} onClose={vi.fn()} />);

      await userEvent.click(await screen.findByRole('button', { name: /^Delete session: 2h on Java/ }));

      const confirm = await screen.findByRole('dialog', { name: 'Delete this session?' });
      expect(confirm).toHaveTextContent('2h on Java');
      expect(deletePomodoro).not.toHaveBeenCalled();
    });

    it('opens in front of the day details, not behind them', async () => {
      render(<DayDetails day={busyDay} onClose={vi.fn()} />);

      await userEvent.click(await screen.findByRole('button', { name: /^Delete session: 2h on Java/ }));

      const layerOf = (name: string) => {
        const root = screen.getByRole('dialog', { name, hidden: true }).closest('[class*="z-["]')!;
        return Number(/z-\[(\d+)\]/.exec(root.className)![1]);
      };
      await screen.findByRole('dialog', { name: 'Delete this session?' });
      expect(layerOf('Delete this session?')).toBeGreaterThan(layerOf('Daily activity'));
    });

    it('keeps the session when the user backs out', async () => {
      render(<DayDetails day={busyDay} onClose={vi.fn()} />);
      await userEvent.click(await screen.findByRole('button', { name: /^Delete session: 2h on Java/ }));

      await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Delete this session?' })).not.toBeInTheDocument());
      expect(deletePomodoro).not.toHaveBeenCalled();
    });

    it('deletes that session by id once confirmed', async () => {
      render(<DayDetails day={busyDay} onClose={vi.fn()} />);
      await userEvent.click(await screen.findByRole('button', { name: /^Delete session: 2h on Java/ }));

      await userEvent.click(await screen.findByRole('button', { name: 'Delete session' }));

      await waitFor(() => expect(deletePomodoro).toHaveBeenCalledWith(7));
      expect(toast.success).toHaveBeenCalledWith('Session deleted.');
      expect(deleteButton()).toBeInTheDocument(); // the list is driven by the data: nothing is hidden by hand
    });

    it('shows the error when it cannot delete', async () => {
      deletePomodoro.mockRejectedValue({ kind: 'database', message: 'disk I/O error' });
      render(<DayDetails day={busyDay} onClose={vi.fn()} />);
      await userEvent.click(await screen.findByRole('button', { name: /^Delete session: 2h on Java/ }));

      await userEvent.click(await screen.findByRole('button', { name: 'Delete session' }));

      await waitFor(() => expect(toast.error).toHaveBeenCalledWith('disk I/O error'));
    });
  });

  describe('editing a session', () => {
    const openEditor = async () => {
      await userEvent.click(await screen.findByRole('button', { name: /^Edit session: 2h on Java/ }));
      return screen.findByRole('form', { name: 'Edit session' });
    };

    it('starts from the values the session has', async () => {
      render(<DayDetails day={busyDay} onClose={vi.fn()} />);

      const form = within(await openEditor());

      expect(form.getByLabelText('Minutes')).toHaveValue(120);
      expect(form.getByLabelText('Project')).toHaveValue('1');
      expect(form.getByLabelText('Task')).toHaveValue('1');
      expect(form.getByLabelText('Goal')).toHaveValue('10');
      expect(form.getByLabelText('Note (optional)')).toHaveValue('Finished chapter 3');
      expect(form.getByRole('button', { name: 'Save' })).toBeDisabled(); // nothing changed yet
    });

    it('changes the note alone, and removing it sends none', async () => {
      render(<DayDetails day={busyDay} onClose={vi.fn()} />);
      const form = within(await openEditor());

      await userEvent.clear(form.getByLabelText('Note (optional)'));
      await userEvent.type(form.getByLabelText('Note (optional)'), '  Reviewed the PR ');
      await userEvent.click(form.getByRole('button', { name: 'Save' }));
      await waitFor(() =>
        expect(updatePomodoro).toHaveBeenLastCalledWith(expect.objectContaining({ id: 7, note: 'Reviewed the PR' }))
      );

      const again = within(await openEditor());
      await userEvent.clear(again.getByLabelText('Note (optional)'));
      await userEvent.click(again.getByRole('button', { name: 'Save' }));
      await waitFor(() => expect(updatePomodoro).toHaveBeenLastCalledWith(expect.objectContaining({ id: 7, note: undefined })));
    });

    it('saves the corrected minutes', async () => {
      render(<DayDetails day={busyDay} onClose={vi.fn()} />);
      const form = within(await openEditor());

      await userEvent.clear(form.getByLabelText('Minutes'));
      await userEvent.type(form.getByLabelText('Minutes'), '45');
      await userEvent.click(form.getByRole('button', { name: 'Save' }));

      await waitFor(() =>
        expect(updatePomodoro).toHaveBeenCalledWith({ id: 7, minutes: 45, idProject: 1, idTask: 1, idGoal: 10, note: 'Finished chapter 3' })
      );
      expect(toast.success).toHaveBeenCalledWith('Session updated.');
      await waitFor(() => expect(screen.queryByRole('form', { name: 'Edit session' })).not.toBeInTheDocument());
    });

    it('can move a session to another project, dropping a goal that is not that project’s', async () => {
      render(<DayDetails day={busyDay} onClose={vi.fn()} />);
      const form = within(await openEditor());

      await userEvent.selectOptions(form.getByLabelText('Project'), '2');
      expect(form.getByLabelText('Goal')).toHaveValue('0'); // Java's goal does not follow it to Guitar
      expect(form.getByRole('option', { name: 'Learn a song' })).toBeInTheDocument();
      expect(form.queryByRole('option', { name: 'Master Java' })).not.toBeInTheDocument();
      await userEvent.click(form.getByRole('button', { name: 'Save' }));

      await waitFor(() =>
        expect(updatePomodoro).toHaveBeenCalledWith({ id: 7, minutes: 120, idProject: 2, idTask: 1, idGoal: undefined, note: 'Finished chapter 3' })
      );
    });

    it('does not offer archived projects for a session that is not theirs', async () => {
      render(<DayDetails day={busyDay} onClose={vi.fn()} />);
      const form = within(await openEditor());

      expect(form.queryByRole('option', { name: 'Old project' })).not.toBeInTheDocument();
    });

    it.each([['0'], ['1441'], ['2.5']])('will not save %s minutes', async (value) => {
      render(<DayDetails day={busyDay} onClose={vi.fn()} />);
      const form = within(await openEditor());

      await userEvent.clear(form.getByLabelText('Minutes'));
      await userEvent.type(form.getByLabelText('Minutes'), value);

      expect(form.getByRole('button', { name: 'Save' })).toBeDisabled();
    });

    it('stays open with the error when saving fails, so nothing typed is lost', async () => {
      updatePomodoro.mockRejectedValue({ kind: 'validation', message: 'That goal belongs to a different project.' });
      render(<DayDetails day={busyDay} onClose={vi.fn()} />);
      const form = within(await openEditor());
      await userEvent.clear(form.getByLabelText('Minutes'));
      await userEvent.type(form.getByLabelText('Minutes'), '30');

      await userEvent.click(form.getByRole('button', { name: 'Save' }));

      await waitFor(() => expect(toast.error).toHaveBeenCalledWith('That goal belongs to a different project.'));
      expect(screen.getByRole('form', { name: 'Edit session' })).toBeInTheDocument();
      expect(form.getByLabelText('Minutes')).toHaveValue(30);
    });

    it('can be cancelled without saving', async () => {
      render(<DayDetails day={busyDay} onClose={vi.fn()} />);
      const form = within(await openEditor());

      await userEvent.click(form.getByRole('button', { name: 'Cancel' }));

      expect(screen.queryByRole('form', { name: 'Edit session' })).not.toBeInTheDocument();
      expect(updatePomodoro).not.toHaveBeenCalled();
    });
  });
});
