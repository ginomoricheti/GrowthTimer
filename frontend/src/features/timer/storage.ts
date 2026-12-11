/**
 * What the timer remembers between launches, in the WebView's localStorage
 * (kept per app identifier, so it survives restarts and updates).
 *
 * Everything read back is validated: storage can be empty, edited or corrupt,
 * and none of that may break the timer. Failures to write are ignored for the
 * same reason (private mode, quota): losing a setting is better than crashing.
 */

import { DEFAULT_SOUND, SOUNDS, type AlarmSettings } from './audio';

export const SETTINGS_LIMITS = {
  workTime: { min: 1, max: 120 },
  breakTime: { min: 1, max: 60 },
  /** Seconds. 0 turns the wrap-up off. */
  wrapUpTime: { min: 0, max: 120 },
  volume: { min: 0, max: 100 },
  /** Seconds before the end of a phase. 0 turns the soft warning off. */
  preWarning: { min: 0, max: 120 },
} as const;

export type TimerSettings = {
  workTime: number;
  breakTime: number;
  /** Seconds of extra work offered when the work phase ends, before the break starts. */
  wrapUpTime: number;
  /** A quiet chime this many seconds before a phase ends; 0 is off. */
  preWarning: number;
} & AlarmSettings;

export const DEFAULT_SETTINGS: TimerSettings = {
  workTime: 50,
  breakTime: 10,
  wrapUpTime: 0,
  preWarning: 0,
  sound: DEFAULT_SOUND,
  volume: 26, // the loudness the alarm always had (see volumeToGain)
  muted: false,
};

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

const isKnownSound = (value: unknown): value is string => SOUNDS.some((sound) => sound.id === value);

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
    preWarning: isIntegerIn(stored?.preWarning, SETTINGS_LIMITS.preWarning)
      ? stored.preWarning
      : DEFAULT_SETTINGS.preWarning,
    sound: isKnownSound(stored?.sound) ? stored.sound : DEFAULT_SETTINGS.sound,
    volume: isIntegerIn(stored?.volume, SETTINGS_LIMITS.volume) ? stored.volume : DEFAULT_SETTINGS.volume,
    muted: typeof stored?.muted === 'boolean' ? stored.muted : DEFAULT_SETTINGS.muted,
  };
};

/** The rule the settings dialog and the stored values must both obey. */
export const isValidSettings = (settings: TimerSettings) =>
  isIntegerIn(settings.workTime, SETTINGS_LIMITS.workTime) &&
  isIntegerIn(settings.breakTime, SETTINGS_LIMITS.breakTime) &&
  isIntegerIn(settings.wrapUpTime, SETTINGS_LIMITS.wrapUpTime) &&
  isIntegerIn(settings.preWarning, SETTINGS_LIMITS.preWarning) &&
  isIntegerIn(settings.volume, SETTINGS_LIMITS.volume) &&
  isKnownSound(settings.sound) &&
  typeof settings.muted === 'boolean';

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
