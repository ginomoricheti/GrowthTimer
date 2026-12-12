import { afterEach, describe, expect, it } from 'vitest';
import { safeParseDate, toLocalDateStr, toLocalDateTimeStr } from './date';

const originalTz = process.env.TZ;

/** Runs the body with the process time zone switched, failing loudly if it didn't take effect. */
const inTimeZone = (tz: string, expectedOffsetMinutes: number, body: () => void) => {
  process.env.TZ = tz;
  expect(new Date(2025, 5, 15, 12).getTimezoneOffset()).toBe(expectedOffsetMinutes);
  body();
};

afterEach(() => {
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});

describe('toLocalDateStr', () => {
  it('formats the local calendar day with zero padding', () => {
    expect(toLocalDateStr(new Date(2025, 0, 5, 10, 0, 0))).toBe('2025-01-05');
  });

  it('keeps 23:59:59 on its day and moves 00:00:00 to the next one', () => {
    expect(toLocalDateStr(new Date(2025, 11, 31, 23, 59, 59))).toBe('2025-12-31');
    expect(toLocalDateStr(new Date(2026, 0, 1, 0, 0, 0))).toBe('2026-01-01');
  });
});

describe('toLocalDateTimeStr', () => {
  it('writes the local time the way the backend does, with zero padding', () => {
    expect(toLocalDateTimeStr(new Date(2025, 0, 5, 9, 3, 7))).toBe('2025-01-05 09:03:07');
  });

  it('reads back as the same moment', () => {
    const moment = new Date(2025, 11, 31, 23, 59, 59);

    expect(safeParseDate(toLocalDateTimeStr(moment)).getTime()).toBe(moment.getTime());
  });
});

describe('safeParseDate', () => {
  it('returns Date instances untouched', () => {
    const date = new Date(2025, 4, 1);
    expect(safeParseDate(date)).toBe(date);
  });

  it('parses "YYYY-MM-DD HH:MM:SS" as local time', () => {
    const parsed = safeParseDate('2025-08-27 17:27:30');

    expect([parsed.getFullYear(), parsed.getMonth(), parsed.getDate()]).toEqual([2025, 7, 27]);
    expect([parsed.getHours(), parsed.getMinutes(), parsed.getSeconds()]).toEqual([17, 27, 30]);
  });

  it('parses a date-only string as local midnight', () => {
    const parsed = safeParseDate('2025-08-27');

    expect([parsed.getDate(), parsed.getHours(), parsed.getMinutes()]).toEqual([27, 0, 0]);
  });

  it('tolerates surrounding whitespace', () => {
    expect(toLocalDateStr(safeParseDate('  2025-08-27 09:00:00 '))).toBe('2025-08-27');
  });

  it('returns an invalid date for garbage', () => {
    expect(Number.isNaN(safeParseDate('not a date').getTime())).toBe(true);
    expect(Number.isNaN(safeParseDate(undefined).getTime())).toBe(true);
  });
});

describe('day grouping around midnight in different time zones', () => {
  it.each([
    ['UTC', 0],
    ['America/Argentina/Buenos_Aires', 180],
    ['Asia/Tokyo', -540],
    ['Pacific/Auckland', -720],
  ] as Array<[string, number]>)('%s: DB timestamps keep the day they were written with', (tz, offset) => {
    inTimeZone(tz, offset, () => {
      expect(toLocalDateStr(safeParseDate('2025-12-31 23:59:59'))).toBe('2025-12-31');
      expect(toLocalDateStr(safeParseDate('2026-01-01 00:00:00'))).toBe('2026-01-01');
    });
  });

  it('timestamps with an explicit zone are converted to the local day', () => {
    // 23:30 UTC on Dec 31st is still Dec 31st in Buenos Aires but already Jan 1st in Tokyo.
    inTimeZone('America/Argentina/Buenos_Aires', 180, () => {
      expect(toLocalDateStr(safeParseDate('2025-12-31T23:30:00Z'))).toBe('2025-12-31');
    });
    inTimeZone('Asia/Tokyo', -540, () => {
      expect(toLocalDateStr(safeParseDate('2025-12-31T23:30:00Z'))).toBe('2026-01-01');
    });
  });

  it.each([
    ['America/Argentina/Buenos_Aires', 180],
    ['Asia/Tokyo', -540],
  ] as Array<[string, number]>)(
    '%s: a late-evening session keeps its local day and time after the ISO round trip',
    (tz, offset) => {
      // The heatmap modal stores `toISOString()` and later reads it back with `new Date()`.
      inTimeZone(tz, offset, () => {
        const written = safeParseDate('2025-06-30 22:15:00');

        const readBack = new Date(written.toISOString());

        expect(toLocalDateStr(readBack)).toBe('2025-06-30');
        expect([readBack.getHours(), readBack.getMinutes()]).toEqual([22, 15]);
        // ...whereas the UTC day would be wrong in at least one of these zones.
        expect(toLocalDateStr(readBack)).toBe(toLocalDateStr(written));
      });
    }
  );

  it('the UTC day of a late-evening session differs from its local day (why toISOString is banned)', () => {
    inTimeZone('America/Argentina/Buenos_Aires', 180, () => {
      const written = safeParseDate('2025-06-30 22:15:00'); // 01:15 on July 1st in UTC

      expect(written.toISOString().slice(0, 10)).toBe('2025-07-01');
      expect(toLocalDateStr(written)).toBe('2025-06-30');
    });
  });

  it('a local time that does not exist (DST gap) stays on the same day', () => {
    inTimeZone('America/New_York', 240, () => {
      // 02:30 on 2025-03-09 is skipped by the spring-forward jump.
      expect(toLocalDateStr(safeParseDate('2025-03-09 02:30:00'))).toBe('2025-03-09');
    });
  });
});
