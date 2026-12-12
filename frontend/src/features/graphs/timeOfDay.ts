import type { TimeOfDayCell } from '@/shared/types';

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

/** `grid[weekday][hour]` is the minutes started in that hour; Monday is row 0. */
export const minutesGrid = (cells: TimeOfDayCell[]): number[][] => {
  const grid = WEEKDAYS.map(() => HOURS.map(() => 0));
  for (const cell of cells) {
    if (cell.weekday in grid && cell.hour in grid[cell.weekday]) grid[cell.weekday][cell.hour] += cell.minutes;
  }
  return grid;
};

/** 0 for an empty hour, up to 1 for the busiest one; every hour with work is at least a little visible. */
export const intensity = (minutes: number, busiest: number): number =>
  minutes <= 0 || busiest <= 0 ? 0 : Math.max(0.12, minutes / busiest);

/** "9:00" style hour label, in the 24-hour clock. */
export const hourLabel = (hour: number): string => `${hour}:00`;
