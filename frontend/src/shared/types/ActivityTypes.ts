/** What one project got done on one day. */
export interface ActivityRow {
  /** Local calendar day, 'YYYY-MM-DD'. */
  date: string;
  idProject: number;
  minutes: number;
  sessions: number;
}

/** What was worked in one hour of one weekday, over a period. */
export interface TimeOfDayCell {
  /** 0 is Monday, 6 is Sunday. */
  weekday: number;
  /** Hour the sessions started in, 0 to 23, local time. */
  hour: number;
  minutes: number;
  sessions: number;
}
