/** One project, category or task of a focus report. */
export interface FocusItem {
  id: number;
  name: string;
  minutes: number;
  /** Minutes in the period of the same length right before. */
  previousMinutes: number;
}

export interface FocusSession {
  /** Local time the block started, 'HH:MM'. */
  time: string;
  project: string;
  task: string;
  minutes: number;
  estimatedMinutes: number | null;
  note: string | null;
  thoughts: string[];
}

export interface FocusDay {
  /** Local calendar day, 'YYYY-MM-DD'. */
  date: string;
  minutes: number;
  sessions: FocusSession[];
}

/** What was worked on over a period (at most a month), compared with the one before it. */
export interface FocusReport {
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
  totalMinutes: number;
  previousTotalMinutes: number;
  sessionCount: number;
  byProject: FocusItem[];
  byCategory: FocusItem[];
  byTask: FocusItem[];
  days: FocusDay[];
}
