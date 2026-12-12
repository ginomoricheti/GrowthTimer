/*
 * Date convention
 *
 * The backend stores every timestamp in local time, without an offset
 * (`datetime('now', 'localtime')`, e.g. '2025-08-27 17:27:30'). The UI must
 * therefore read those strings as local time and group by *local* calendar day
 * with `toLocalDateStr`. Never derive a day with `toISOString().slice(0, 10)`
 * or by splitting an ISO string: that is the UTC day and shifts sessions
 * recorded late in the evening (UTC-) or early in the morning (UTC+).
 */

/** Local calendar day as 'YYYY-MM-DD'. */
export const toLocalDateStr = (d: Date): string => {
  const year = d.getFullYear();
  const month = d.getMonth() + 1;
  const day = d.getDate();
  return `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
};

/** Local date and time as 'YYYY-MM-DD HH:MM:SS', the form the backend stores and accepts. */
export const toLocalDateTimeStr = (d: Date): string => {
  const pad = (value: number) => value.toString().padStart(2, '0');
  return `${toLocalDateStr(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

/**
 * Parses the timestamps the backend sends. 'YYYY-MM-DD[ HH:MM:SS]' strings are
 * built from their components, i.e. interpreted in the local time zone.
 */
export const safeParseDate = (raw: unknown): Date => {
  if (raw instanceof Date) return raw;

  if (typeof raw === 'string') {
    const trimmed = raw.trim();

    // Date with time, e.g. "2025-08-27 17:27:30"
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimmed)) {
      const [datePart, timePart] = trimmed.split(' ');
      const [year, month, day] = datePart.split('-').map(Number);
      const [hour, minute, second] = timePart.split(':').map(Number);

      return new Date(year, month - 1, day, hour, minute, second);
    }

    // Date only, e.g. "2025-08-27"
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [year, month, day] = trimmed.split('-').map(Number);
      return new Date(year, month - 1, day);
    }

    // Any other format
    let candidate = trimmed;
    if (candidate.includes(' ') && !candidate.includes('T')) {
      candidate = candidate.replace(' ', 'T');
    }

    let d = new Date(candidate);
    if (isNaN(d.getTime())) {
      const onlyDate = candidate.split('T')[0] || candidate.split(' ')[0];
      const [year, month, day] = onlyDate.split('-').map(Number);
      if (year && month && day) {
        d = new Date(year, month - 1, day);
      }
    }
    return d;
  }

  return new Date(String(raw));
};
