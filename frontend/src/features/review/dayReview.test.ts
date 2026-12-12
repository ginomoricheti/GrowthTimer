import { describe, expect, it } from 'vitest';
import { buildDayReview } from './dayReview';
import type { GoalGet, PomodoroRecordGet, ProjectGet } from '@/shared/types';

const goal = (id: number, title: string, completedMinutes: number, targetMinutes: number): GoalGet => ({
  id, title, targetMinutes, completedMinutes, isCompleted: false, createdAt: '', updatedAt: '',
});
const project = (id: number, name: string, goals: GoalGet[] = []): ProjectGet => ({
  id, name, idCategory: 1, categoryName: 'C', archived: false, goals, totalTimeMinutes: 0,
});
const session = (
  id: number, date: string, minutes: number, projectId: number, projectName: string, extra: Partial<PomodoroRecordGet> = {}
): PomodoroRecordGet => ({
  id, date, minutes, projectId, project: projectName, goalId: null, task: { id: 1, name: 'Study', totalTimeMinutes: 0, color: '#fff' }, note: null, ...extra,
});

const today = new Date(2026, 11, 12, 20, 0);
const projects = [project(1, 'Java', [goal(10, '1000 hours', 540, 1000), goal(11, 'Spring', 30, 60)]), project(2, 'Guitar')];

describe('buildDayReview', () => {
  it('adds up only the sessions of that local day', () => {
    const review = buildDayReview(
      [
        session(1, '2026-12-11 23:59:59', 99, 1, 'Java'),
        session(2, '2026-12-12 00:00:00', 30, 1, 'Java'),
        session(3, '2026-12-12 23:59:59', 45, 2, 'Guitar'),
        session(4, '2026-12-13 00:00:00', 99, 1, 'Java'),
      ],
      projects,
      today
    );

    expect(review.minutes).toBe(75);
    expect(review.sessions).toBe(2);
  });

  it('lists the projects with most minutes first', () => {
    const review = buildDayReview(
      [session(1, '2026-12-12 09:00:00', 30, 2, 'Guitar'), session(2, '2026-12-12 10:00:00', 40, 1, 'Java'), session(3, '2026-12-12 11:00:00', 20, 2, 'Guitar')],
      projects,
      today
    );

    expect(review.projects).toEqual([
      { project: 'Guitar', minutes: 50 },
      { project: 'Java', minutes: 40 },
    ]);
  });

  it('lists the goals worked on with the day and the overall progress, most worked first', () => {
    const review = buildDayReview(
      [
        session(1, '2026-12-12 09:00:00', 20, 1, 'Java', { goalId: 11 }),
        session(2, '2026-12-12 10:00:00', 40, 1, 'Java', { goalId: 10 }),
        session(3, '2026-12-12 11:00:00', 25, 1, 'Java', { goalId: 10 }),
        session(4, '2026-12-12 12:00:00', 10, 2, 'Guitar'),
      ],
      projects,
      today
    );

    expect(review.goals).toEqual([
      { id: 10, title: '1000 hours', projectName: 'Java', todayMinutes: 65, completedMinutes: 540, targetMinutes: 1000 },
      { id: 11, title: 'Spring', projectName: 'Java', todayMinutes: 20, completedMinutes: 30, targetMinutes: 60 },
    ]);
  });

  it('skips a goal that no longer exists', () => {
    const review = buildDayReview([session(1, '2026-12-12 09:00:00', 20, 1, 'Java', { goalId: 999 })], projects, today);

    expect(review.goals).toEqual([]);
    expect(review.minutes).toBe(20);
  });

  it('collects the notes of the day in the order they were written', () => {
    const review = buildDayReview(
      [
        session(1, '2026-12-12 09:05:00', 20, 1, 'Java', { note: 'Chapter 3' }),
        session(2, '2026-12-12 10:00:00', 20, 1, 'Java'),
        session(3, '2026-12-12 18:30:00', 20, 2, 'Guitar', { note: 'Scales' }),
      ],
      projects,
      today
    );

    expect(review.notes).toEqual([
      { time: '09:05', project: 'Java', task: 'Study', note: 'Chapter 3' },
      { time: '18:30', project: 'Guitar', task: 'Study', note: 'Scales' },
    ]);
  });

  it('is empty on a day without sessions', () => {
    const review = buildDayReview([session(1, '2026-12-11 09:00:00', 20, 1, 'Java')], projects, today);

    expect(review).toEqual({ minutes: 0, sessions: 0, projects: [], goals: [], notes: [] });
  });
});
