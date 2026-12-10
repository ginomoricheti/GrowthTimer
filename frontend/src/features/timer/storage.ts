/**
 * What the timer remembers between launches, in the WebView's localStorage
 * (kept per app identifier, so it survives restarts and updates).
 *
 * Everything read back is validated: storage can be empty, edited or corrupt,
 * and none of that may break the timer. Failures to write are ignored for the
 * same reason (private mode, quota): losing a setting is better than crashing.
 */

export const SETTINGS_LIMITS = {
  workTime: { min: 1, max: 120 },
  breakTime: { min: 1, max: 60 },
  /** Seconds. 0 turns the wrap-up off. */
  wrapUpTime: { min: 0, max: 120 },
} as const;

export type TimerSettings = {
  workTime: number;
  breakTime: number;
  /** Seconds of extra work offered when the work phase ends, before the break starts. */
  wrapUpTime: number;
};

export const DEFAULT_SETTINGS: TimerSettings = { workTime: 50, breakTime: 10, wrapUpTime: 0 };

/** Work done in a session that has not been saved yet. */
export type PendingSession = { workedSeconds: number; savedAt: number };

const SETTINGS_KEY = 'growthtimer.settings';
const PENDING_SESSION_KEY = 'growthtimer.pendingSession';

const read = (key: string): unknown => {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
};

const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Nothing to do: see the note at the top.
  }
};

const remove = (key: string) => {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing to do: see the note at the top.
  }
};

const isIntegerIn = (value: unknown, { min, max }: { min: number; max: number }): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;

export const loadSettings = (): TimerSettings => {
  const stored = read(SETTINGS_KEY) as Partial<TimerSettings> | null;
  return {
    workTime: isIntegerIn(stored?.workTime, SETTINGS_LIMITS.workTime) ? stored.workTime : DEFAULT_SETTINGS.workTime,
    breakTime: isIntegerIn(stored?.breakTime, SETTINGS_LIMITS.breakTime)
      ? stored.breakTime
      : DEFAULT_SETTINGS.breakTime,
    wrapUpTime: isIntegerIn(stored?.wrapUpTime, SETTINGS_LIMITS.wrapUpTime)
      ? stored.wrapUpTime
      : DEFAULT_SETTINGS.wrapUpTime,
  };
};

/** The rule the settings dialog and the stored values must both obey. */
export const isValidSettings = ({ workTime, breakTime, wrapUpTime }: TimerSettings) =>
  isIntegerIn(workTime, SETTINGS_LIMITS.workTime) &&
  isIntegerIn(breakTime, SETTINGS_LIMITS.breakTime) &&
  isIntegerIn(wrapUpTime, SETTINGS_LIMITS.wrapUpTime);

export const saveSettings = (settings: TimerSettings) => write(SETTINGS_KEY, settings);

export const loadPendingSession = (): PendingSession | null => {
  const stored = read(PENDING_SESSION_KEY) as Partial<PendingSession> | null;
  if (
    typeof stored?.workedSeconds !== 'number' ||
    !Number.isInteger(stored.workedSeconds) ||
    stored.workedSeconds <= 0 ||
    typeof stored.savedAt !== 'number'
  ) {
    return null;
  }
  return { workedSeconds: stored.workedSeconds, savedAt: stored.savedAt };
};

export const savePendingSession = (workedSeconds: number) =>
  write(PENDING_SESSION_KEY, { workedSeconds, savedAt: Date.now() } satisfies PendingSession);

export const clearPendingSession = () => remove(PENDING_SESSION_KEY);
