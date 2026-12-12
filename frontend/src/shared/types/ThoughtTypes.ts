/** Something that crossed the mind during a work block, parked to deal with later. */
export interface ThoughtGet {
  id: number;
  text: string;
  /** Local time, `YYYY-MM-DD HH:MM:SS`. */
  date: string;
}

/** Open: still to deal with. Done: dealt with. Dropped: let go of. */
export type ThoughtStatus = 'open' | 'done' | 'dropped';

/** Longest thought the backend accepts (services/validation.rs). */
export const MAX_THOUGHT_LENGTH = 280;
