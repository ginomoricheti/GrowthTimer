/** Something the user means to do on a day: decided about, never silently deleted. */
export interface IntentionGet {
  id: number;
  text: string;
  /** Local day it is for, 'YYYY-MM-DD'. */
  day: string;
}

/** Open: still to do. Done: done. Dropped: let go of on purpose. */
export type IntentionStatus = 'open' | 'done' | 'dropped';
