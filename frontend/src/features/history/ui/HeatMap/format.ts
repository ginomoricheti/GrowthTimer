import { safeParseDate } from '@/shared/utils/date';

/** 45 -> "45m", 120 -> "2h", 150 -> "2h 30m". */
export const formatDuration = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  if (rest === 0) return `${hours}h`;
  return `${hours}h ${rest}m`;
};

/** 'YYYY-MM-DD' -> "Wednesday, August 27, 2025" (read as a local day). */
export const formatDay = (date: string): string =>
  safeParseDate(date).toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
