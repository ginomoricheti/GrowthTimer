export interface TaskGet {
  id: number;
  name: string;
  color?: string;
  totalTimeMinutes: number;
}

/** A session of a task that has a note: one entry of the task's timeline. */
export interface TaskNote {
  id: number;
  /** Local time, 'YYYY-MM-DD HH:MM:SS'. */
  date: string;
  minutes: number;
  project: string;
  note: string;
}

export interface TaskPost {
  name: string;
}
