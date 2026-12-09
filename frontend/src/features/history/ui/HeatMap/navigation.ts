import { safeParseDate, toLocalDateStr } from '@/shared/utils/date';

/**
 * Where a keyboard press moves the focused day. The grid has one row per
 * weekday and one column per week, so Up/Down step a day and Left/Right a week.
 * Returns null when the key does nothing here, or when the move would leave `year`.
 */
export const moveFocus = (current: string, key: string, year: number): string | null => {
  const day = safeParseDate(current);

  switch (key) {
    case 'ArrowUp':
      day.setDate(day.getDate() - 1);
      break;
    case 'ArrowDown':
      day.setDate(day.getDate() + 1);
      break;
    case 'ArrowLeft':
      day.setDate(day.getDate() - 7);
      break;
    case 'ArrowRight':
      day.setDate(day.getDate() + 7);
      break;
    case 'Home':
      return `${year}-01-01`;
    case 'End':
      return `${year}-12-31`;
    default:
      return null;
  }

  return day.getFullYear() === year ? toLocalDateStr(day) : null;
};
