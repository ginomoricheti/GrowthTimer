import { safeParseDate } from '@/shared/utils/date';

export { formatDuration } from '@/shared/utils/duration';

/** 'YYYY-MM-DD' -> "Wednesday, August 27, 2025" (read as a local day). */
export const formatDay = (date: string): string =>
  safeParseDate(date).toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
