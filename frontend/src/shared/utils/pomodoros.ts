import type { PomodoroRecordGet } from '@/shared/types';
import { safeParseDate, toLocalDateStr } from './date';

/** Minutes of saved sessions that fall on the local calendar day of `day`. */
export const minutesWorkedOn = (pomodoros: PomodoroRecordGet[], day: Date = new Date()): number => {
  const dayKey = toLocalDateStr(day);

  return pomodoros.reduce(
    (total, p) => (toLocalDateStr(safeParseDate(p.date)) === dayKey ? total + p.minutes : total),
    0
  );
};
