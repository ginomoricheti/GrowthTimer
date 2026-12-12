import { TaskGet } from "./TaskTypes";

export interface PomodoroRecordGet {
  id: number;
  date: Date | string;
  minutes: number;
  projectId: number;
  project: string;
  goalId?: number | null;
  task?: TaskGet;
  /** What the session got done; at most MAX_NOTE_LENGTH characters. */
  note?: string | null;
}

/** Longest note the backend accepts (services/validation.rs). */
export const MAX_NOTE_LENGTH = 280;

export interface PomodoroRecordPost {
  minutes: number;
  idProject: number;
  idTask: number;
  idGoal?: number;
  /** Left out (or blank) means no note; on an edit it replaces the previous one. */
  note?: string;
  /** Thoughts parked while the session ran; they now belong to it. */
  thoughtIds?: number[];
}

export interface PomodoroRecordPut extends PomodoroRecordPost {
  id: number;
}
