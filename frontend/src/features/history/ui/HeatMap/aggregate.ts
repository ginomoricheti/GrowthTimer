import type { PomodoroRecordGet } from '@/shared/types';
import { safeParseDate, toLocalDateStr } from '@/shared/utils/date';

export interface ProjectMinutes {
  project: string;
  minutes: number;
}

/** One finished session, as the day details list it (and edit it). */
export interface DayEntry {
  id: number;
  at: Date;
  minutes: number;
  projectId: number;
  projectName: string;
  /** 0 when the session has no task. */
  taskId: number;
  taskName: string | null;
  goalId: number | null;
  note: string | null;
  /** Minutes the session was expected to take, when the user said. */
  estimatedMinutes: number | null;
}

export interface DaySummary {
  /** Local calendar day, 'YYYY-MM-DD'. */
  date: string;
  minutes: number;
  /** Minutes per project, in the order the projects first appear that day. */
  projects: ProjectMinutes[];
  entries: DayEntry[];
  /** The project with the most minutes that day, or null on an empty day. */
  mainProject: string | null;
}

const UNKNOWN_PROJECT = 'No project';

type Accumulator = { minutes: number; projects: Map<string, number>; entries: DayEntry[] };

/** Groups sessions by *local* calendar day (see the date convention in shared/utils/date). */
export const aggregateByDay = (sessions: PomodoroRecordGet[]): Map<string, Accumulator> => {
  const days = new Map<string, Accumulator>();

  for (const session of sessions) {
    const minutes = Number(session.minutes) || 0;
    const at = safeParseDate(session.date);
    const key = toLocalDateStr(at);

    const day: Accumulator = days.get(key) ?? { minutes: 0, projects: new Map(), entries: [] };
    day.minutes += minutes;
    const project = session.project ?? UNKNOWN_PROJECT;
    day.entries.push({
      id: session.id,
      at,
      minutes,
      projectId: session.projectId,
      projectName: project,
      taskId: session.task?.id ?? 0,
      taskName: session.task?.name ?? null,
      goalId: session.goalId ?? null,
      note: session.note ?? null,
      estimatedMinutes: session.estimatedMinutes ?? null,
    });
    day.projects.set(project, (day.projects.get(project) ?? 0) + minutes);
    days.set(key, day);
  }

  return days;
};

const mainProjectOf = (projects: ProjectMinutes[]): string | null =>
  projects.length === 0 ? null : projects.reduce((a, b) => (b.minutes > a.minutes ? b : a)).project;

/** Every day of `year` in calendar order, with that day's activity (empty days included). */
export const summarizeYear = (sessions: PomodoroRecordGet[], year: number): DaySummary[] => {
  const days = aggregateByDay(sessions);
  const summaries: DaySummary[] = [];

  for (let day = new Date(year, 0, 1); day.getFullYear() === year; day.setDate(day.getDate() + 1)) {
    const date = toLocalDateStr(day);
    const found = days.get(date);
    const projects = found ? [...found.projects].map(([project, minutes]) => ({ project, minutes })) : [];

    summaries.push({
      date,
      minutes: found?.minutes ?? 0,
      projects,
      entries: found?.entries ?? [],
      mainProject: mainProjectOf(projects),
    });
  }

  return summaries;
};
