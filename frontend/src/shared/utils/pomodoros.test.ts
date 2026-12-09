import { describe, expect, it } from 'vitest';
import type { PomodoroRecordGet } from '@/shared/types';
import { minutesWorkedOn } from './pomodoros';

const session = (date: string, minutes: number): PomodoroRecordGet => ({
  id: 1,
  date,
  minutes,
  projectId: 1,
  project: 'Java',
});

describe('minutesWorkedOn', () => {
  const today = new Date(2025, 5, 30, 14, 0, 0);

  it('is 0 when there are no sessions', () => {
    expect(minutesWorkedOn([], today)).toBe(0);
  });

  it('adds up only the sessions of that local day', () => {
    const sessions = [
      session('2025-06-30 08:00:00', 50),
      session('2025-06-30 22:15:00', 25),
      session('2025-06-29 23:59:59', 100),
      session('2025-07-01 00:00:00', 100),
    ];

    expect(minutesWorkedOn(sessions, today)).toBe(75);
  });

  it('accepts Date values as well as DB strings', () => {
    const sessions: PomodoroRecordGet[] = [
      { id: 2, date: new Date(2025, 5, 30, 9, 0), minutes: 30, projectId: 1, project: 'Java' },
      session('2025-06-30 10:00:00', 20),
    ];

    expect(minutesWorkedOn(sessions, today)).toBe(50);
  });

  it('defaults to the current day', () => {
    const now = new Date();
    const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} 12:00:00`;

    expect(minutesWorkedOn([session(stamp, 40)])).toBe(40);
  });
});
