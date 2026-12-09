/** What one project got done on one day. */
export interface ActivityRow {
  /** Local calendar day, 'YYYY-MM-DD'. */
  date: string;
  idProject: number;
  minutes: number;
  sessions: number;
}
