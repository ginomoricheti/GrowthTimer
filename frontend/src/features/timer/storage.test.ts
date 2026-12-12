import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SETTINGS,
  clearPendingSession,
  isValidSettings,
  loadPendingSession,
  loadSettings,
  savePendingSession,
  saveSettings,
} from './storage';

describe('timer settings', () => {
  beforeEach(() => localStorage.clear());

  it('falls back to the defaults when nothing is stored', () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('remembers what was saved', () => {
    const saved = {
      workTime: 25,
      breakTime: 5,
      wrapUpTime: 45,
      preWarning: 60,
      elastic: true,
      elasticRatio: 4,
      elasticBreakMax: 20,
      elasticReminder: 0,
      breakTips: false,
      globalShortcut: 'Ctrl+Alt+P',
      sound: 'sound_2',
      volume: 80,
      muted: true,
    };
    saveSettings(saved);

    expect(loadSettings()).toEqual(saved);
  });

  it.each([
    ['not JSON', 'oops'],
    ['not an object', '42'],
    ['out of range', JSON.stringify({ workTime: 9999, breakTime: 0 })],
    ['not integers', JSON.stringify({ workTime: 12.5, breakTime: '5', wrapUpTime: 1.5 })],
    ['wrap-up out of range', JSON.stringify({ wrapUpTime: 121 })],
    ['elastic settings out of range or of the wrong type', JSON.stringify({ elastic: 'yes', elasticRatio: 1, elasticBreakMax: 61, elasticReminder: -1 })],
    ['unknown sound, bad volume and mute', JSON.stringify({ sound: 'sound_99', volume: 'loud', muted: 'yes', breakTips: 'sure', globalShortcut: 42 })],
  ])('ignores corrupt storage (%s)', (_name, raw) => {
    localStorage.setItem('growthtimer.settings', raw);

    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('validates with the same limits the dialog uses', () => {
    const ok = DEFAULT_SETTINGS;
    expect(isValidSettings({ ...ok, workTime: 120, breakTime: 60, wrapUpTime: 120, preWarning: 120, volume: 100 })).toBe(true);
    expect(isValidSettings({ ...ok, workTime: 1, breakTime: 1, wrapUpTime: 0, preWarning: 0, volume: 0 })).toBe(true);
    expect(isValidSettings({ ...ok, workTime: 121 })).toBe(false);
    expect(isValidSettings({ ...ok, breakTime: 61 })).toBe(false);
    expect(isValidSettings({ ...ok, workTime: 0 })).toBe(false);
    expect(isValidSettings({ ...ok, workTime: 25.5 })).toBe(false);
    expect(isValidSettings({ ...ok, wrapUpTime: 121 })).toBe(false);
    expect(isValidSettings({ ...ok, wrapUpTime: -1 })).toBe(false);
    expect(isValidSettings({ ...ok, preWarning: 121 })).toBe(false);
    expect(isValidSettings({ ...ok, volume: 101 })).toBe(false);
    expect(isValidSettings({ ...ok, sound: 'sound_99' })).toBe(false);
    expect(isValidSettings({ ...ok, muted: 'yes' as unknown as boolean })).toBe(false);
    expect(isValidSettings({ ...ok, elastic: true, elasticRatio: 2, elasticBreakMax: 1, elasticReminder: 0 })).toBe(true);
    expect(isValidSettings({ ...ok, elasticRatio: 20, elasticBreakMax: 60, elasticReminder: 120 })).toBe(true);
    expect(isValidSettings({ ...ok, elasticRatio: 1 })).toBe(false);
    expect(isValidSettings({ ...ok, elasticRatio: 21 })).toBe(false);
    expect(isValidSettings({ ...ok, elasticBreakMax: 0 })).toBe(false);
    expect(isValidSettings({ ...ok, elasticReminder: 121 })).toBe(false);
    expect(isValidSettings({ ...ok, elastic: 'yes' as unknown as boolean })).toBe(false);
    expect(isValidSettings({ ...ok, breakTips: false })).toBe(true);
    expect(isValidSettings({ ...ok, breakTips: 'yes' as unknown as boolean })).toBe(false);
    expect(isValidSettings({ ...ok, globalShortcut: 'Ctrl+Alt+P' })).toBe(true);
    expect(isValidSettings({ ...ok, globalShortcut: '' })).toBe(true);
    expect(isValidSettings({ ...ok, globalShortcut: 'Ctrl + Alt + P' })).toBe(false);
    expect(isValidSettings({ ...ok, globalShortcut: 'x'.repeat(41) })).toBe(false);
    expect(isValidSettings({ ...ok, globalShortcut: 7 as unknown as string })).toBe(false);
  });

  it('keeps a valid half when the other one is corrupt', () => {
    localStorage.setItem('growthtimer.settings', JSON.stringify({ workTime: 30, breakTime: -1 }));

    expect(loadSettings()).toEqual({ ...DEFAULT_SETTINGS, workTime: 30 });
  });
});

describe('pending session', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('is empty by default', () => {
    expect(loadPendingSession()).toBeNull();
  });

  it('remembers the worked seconds until cleared', () => {
    savePendingSession(1500);
    expect(loadPendingSession()).toMatchObject({ workedSeconds: 1500 });

    clearPendingSession();
    expect(loadPendingSession()).toBeNull();
  });

  it.each([
    ['zero seconds', { workedSeconds: 0, savedAt: 1 }],
    ['negative seconds', { workedSeconds: -5, savedAt: 1 }],
    ['fractional seconds', { workedSeconds: 1.5, savedAt: 1 }],
    ['wrong types', { workedSeconds: '90', savedAt: 1 }],
  ])('ignores an invalid record (%s)', (_name, record) => {
    localStorage.setItem('growthtimer.pendingSession', JSON.stringify(record));

    expect(loadPendingSession()).toBeNull();
  });

  it('never throws when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('denied');
    });

    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect(loadPendingSession()).toBeNull();
    expect(() => saveSettings(DEFAULT_SETTINGS)).not.toThrow();
    expect(() => savePendingSession(60)).not.toThrow();
    expect(() => clearPendingSession()).not.toThrow();
  });
});
