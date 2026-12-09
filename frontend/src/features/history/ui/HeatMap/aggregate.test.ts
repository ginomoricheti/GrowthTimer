import { describe, expect, it } from 'vitest';
import type { PomodoroRecordGet } from '@/shared/types';
import { summarizeYear } from './aggregate';

let nextId = 1;
const session = (date: string, minutes: number, project = 'Java', task = 'Study') =>
  ({
    id: nextId++,
    date,
    minutes,
    projectId: 1,
    goalId: null,
    project,
    task: task ? { id: 1, name: task, totalTimeMinutes: 0 } : undefined,
  }) as PomodoroRecordGet;

const dayOf = (days: ReturnType<typeof summarizeYear>, date: string) => days.find((d) => d.date === date)!;

describe('summarizeYear', () => {
  it('has one entry per calendar day, in order, empty days included', () => {
    const days2025 = summarizeYear([], 2025);
    const days2024 = summarizeYear([], 2024);

    expect(days2025).toHaveLength(365);
    expect(days2024).toHaveLength(366); // leap year
    expect(days2025[0].date).toBe('2025-01-01');
    expect(days2025.at(-1)!.date).toBe('2025-12-31');
    expect(days2025[0]).toMatchObject({ minutes: 0, projects: [], entries: [], mainProject: null });
  });

  it('adds up the minutes of a day and splits them by project', () => {
    const days = summarizeYear(
      [
        session('2025-08-27 09:00:00', 50, 'Java'),
        session('2025-08-27 15:00:00', 25, 'Guitar'),
        session('2025-08-27 18:00:00', 30, 'Java'),
      ],
      2025
    );

    expect(dayOf(days, '2025-08-27')).toMatchObject({
      minutes: 105,
      projects: [
        { project: 'Java', minutes: 80 },
        { project: 'Guitar', minutes: 25 },
      ],
      mainProject: 'Java',
    });
  });

  it('files a session under its local day, even late in the evening', () => {
    // The backend stores local time: 23:30 is still the 27th, 00:10 is already the 28th.
    const days = summarizeYear(
      [session('2025-08-27 23:30:00', 40), session('2025-08-28 00:10:00', 15)],
      2025
    );

    expect(dayOf(days, '2025-08-27').minutes).toBe(40);
    expect(dayOf(days, '2025-08-28').minutes).toBe(15);
  });

  it('ignores sessions of other years', () => {
    const days = summarizeYear([session('2024-12-31 10:00:00', 60), session('2026-01-01 10:00:00', 60)], 2025);

    expect(days.every((d) => d.minutes === 0)).toBe(true);
  });

  it('keeps each session with its time and task, and tolerates missing data', () => {
    const days = summarizeYear(
      [
        session('2025-03-03 08:15:00', 20, 'Java', 'Study'),
        { ...session('2025-03-03 10:00:00', 10, 'x', ''), project: undefined } as unknown as PomodoroRecordGet,
      ],
      2025
    );

    const { entries, projects } = dayOf(days, '2025-03-03');
    expect(entries.map((e) => [e.at.getHours(), e.minutes, e.taskName])).toEqual([
      [8, 20, 'Study'],
      [10, 10, null],
    ]);
    expect(projects.map((p) => p.project)).toEqual(['Java', 'No project']);
  });

  it('keeps what is needed to edit a session: its ids and project', () => {
    const days = summarizeYear(
      [{ ...session('2025-03-03 08:15:00', 20, 'Java', 'Study'), id: 42, projectId: 5, goalId: 9 }],
      2025
    );

    expect(dayOf(days, '2025-03-03').entries[0]).toMatchObject({
      id: 42,
      projectId: 5,
      projectName: 'Java',
      taskId: 1,
      goalId: 9,
    });
  });

  it('treats a non-numeric amount of minutes as zero instead of poisoning the total', () => {
    const days = summarizeYear(
      [session('2025-05-05 09:00:00', 30), { ...session('2025-05-05 10:00:00', 0), minutes: NaN }],
      2025
    );

    expect(dayOf(days, '2025-05-05').minutes).toBe(30);
  });
});
