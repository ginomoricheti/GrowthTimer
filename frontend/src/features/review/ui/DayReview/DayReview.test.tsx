import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DayReview from './DayReview';
import type { PomodoroRecordGet, ProjectGet } from '@/shared/types';

const data = vi.hoisted(() => ({ pomodoros: [] as PomodoroRecordGet[], projects: [] as ProjectGet[] }));
vi.mock('@/shared/context/AppDataContext', () => ({
  usePomodoros: () => ({ pomodoros: data.pomodoros }),
  useProjects: () => ({ projects: data.projects }),
}));
vi.mock('../../../intentions/ui/IntentionList/IntentionList', () => ({ default: () => <p>today's intentions</p> }));
vi.mock('../../../thoughts/ui/ThoughtReview/ThoughtReview', () => ({ default: () => <p>parked thoughts to review</p> }));

const now = new Date();
const stamp = (hour: number, minute = 0) => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(hour)}:${pad(minute)}:00`;
};
const session = (id: number, hour: number, minutes: number, extra: Partial<PomodoroRecordGet> = {}): PomodoroRecordGet => ({
  id, date: stamp(hour), minutes, projectId: 1, project: 'Java', goalId: null,
  task: { id: 1, name: 'Study', totalTimeMinutes: 0, color: '#fff' }, note: null, ...extra,
});

describe('DayReview', () => {
  beforeEach(() => {
    data.projects = [
      {
        id: 1, name: 'Java', idCategory: 1, categoryName: 'C', archived: false, totalTimeMinutes: 0,
        goals: [{ id: 10, title: '1000 hours', targetMinutes: 1000, completedMinutes: 500, isCompleted: false, createdAt: '', updatedAt: '' }],
      },
    ];
    data.pomodoros = [
      session(1, 9, 90, { goalId: 10, note: 'Chapter 3' }),
      session(2, 14, 30),
      { ...session(3, 10, 99), date: '2000-01-01 10:00:00' },
    ];
  });

  it('shows nothing while closed', () => {
    render(<DayReview isOpen={false} onClose={vi.fn()} />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sums up today: time, sessions, projects, goals and notes', () => {
    render(<DayReview isOpen onClose={vi.fn()} />);

    expect(screen.getByText('2h', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByText(/in 2 sessions/)).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Projects today' })).getByText('Java')).toBeInTheDocument();
    const goals = within(screen.getByRole('region', { name: 'Goals today' }));
    expect(goals.getByText('1000 hours')).toBeInTheDocument();
    expect(goals.getByText('+1h 30m · 50%')).toBeInTheDocument();
    const notes = within(screen.getByRole('region', { name: 'Notes today' }));
    expect(notes.getByText('Chapter 3')).toBeInTheDocument();
    expect(notes.getByText('09:00 · Java · Study')).toBeInTheDocument();
  });

  it('leaves out the goals and the notes when there are none', () => {
    data.pomodoros = [session(1, 9, 30)];
    render(<DayReview isOpen onClose={vi.fn()} />);

    expect(screen.queryByRole('region', { name: 'Goals today' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Notes today' })).not.toBeInTheDocument();
  });

  it('says so on a day without sessions, and still offers the parked thoughts', () => {
    data.pomodoros = [];
    render(<DayReview isOpen onClose={vi.fn()} />);

    expect(screen.getByText('Nothing recorded today yet.')).toBeInTheDocument();
    expect(screen.getByText('parked thoughts to review')).toBeInTheDocument();
  });

  it('has the intentions of the day at the top', () => {
    render(<DayReview isOpen onClose={vi.fn()} />);

    expect(screen.getByText("today's intentions")).toBeInTheDocument();
  });

  it('closes the day', async () => {
    const onClose = vi.fn();
    render(<DayReview isOpen onClose={onClose} />);

    await userEvent.click(screen.getByRole('button', { name: 'Close the day' }));

    expect(onClose).toHaveBeenCalled();
  });
});
