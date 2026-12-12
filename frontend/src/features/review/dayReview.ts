import type { PomodoroRecordGet, ProjectGet } from '@/shared/types';
import { aggregateByDay } from '../history/ui/HeatMap/aggregate';
import { toLocalDateStr } from '@/shared/utils/date';

export interface ReviewGoal {
  id: number;
  title: string;
  projectName: string;
  /** Minutes of this goal worked on the day. */
  todayMinutes: number;
  completedMinutes: number;
  targetMinutes: number;
}

export interface ReviewNote {
  /** Local time the session ended, 'HH:MM'. */
  time: string;
  project: string;
  task: string | null;
  note: string;
}

/** What one day was about, from the sessions already loaded. */
export interface DayReview {
  minutes: number;
  sessions: number;
  /** Most minutes first. */
  projects: { project: string; minutes: number }[];
  /** The goals that were worked on, most minutes first. */
  goals: ReviewGoal[];
  /** Notes of the day in the order they were written. */
  notes: ReviewNote[];
}

const clock = (date: Date) =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

/** The review of the local day of `day`: time per project and goal, and the session notes. */
export const buildDayReview = (pomodoros: PomodoroRecordGet[], projects: ProjectGet[], day: Date): DayReview => {
  const found = aggregateByDay(pomodoros).get(toLocalDateStr(day));
  const entries = found?.entries ?? [];

  const goalsById = new Map(
    projects.flatMap((project) => (project.goals ?? []).map((goal) => [goal.id, { goal, project }] as const))
  );
  const todayByGoal = new Map<number, number>();
  for (const entry of entries) {
    if (entry.goalId !== null) todayByGoal.set(entry.goalId, (todayByGoal.get(entry.goalId) ?? 0) + entry.minutes);
  }

  return {
    minutes: found?.minutes ?? 0,
    sessions: entries.length,
    projects: [...(found?.projects ?? [])]
      .map(([project, minutes]) => ({ project, minutes }))
      .sort((a, b) => b.minutes - a.minutes),
    goals: [...todayByGoal]
      .flatMap(([id, todayMinutes]) => {
        const known = goalsById.get(id);
        return known
          ? [
              {
                id,
                title: known.goal.title,
                projectName: known.project.name,
                todayMinutes,
                completedMinutes: known.goal.completedMinutes,
                targetMinutes: known.goal.targetMinutes,
              },
            ]
          : [];
      })
      .sort((a, b) => b.todayMinutes - a.todayMinutes),
    notes: entries
      .filter((entry) => entry.note)
      .map((entry) => ({ time: clock(entry.at), project: entry.projectName, task: entry.taskName, note: entry.note! })),
  };
};
