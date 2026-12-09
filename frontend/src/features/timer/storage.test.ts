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
    saveSettings({ workTime: 25, breakTime: 5 });

    expect(loadSettings()).toEqual({ workTime: 25, breakTime: 5 });
  });

  it.each([
    ['not JSON', 'oops'],
    ['not an object', '42'],
    ['out of range', JSON.stringify({ workTime: 9999, breakTime: 0 })],
    ['not integers', JSON.stringify({ workTime: 12.5, breakTime: '5' })],
  ])('ignores corrupt storage (%s)', (_name, raw) => {
    localStorage.setItem('growthtimer.settings', raw);

    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('validates with the same limits the dialog uses', () => {
    expect(isValidSettings({ workTime: 120, breakTime: 60 })).toBe(true);
    expect(isValidSettings({ workTime: 1, breakTime: 1 })).toBe(true);
    expect(isValidSettings({ workTime: 121, breakTime: 5 })).toBe(false);
    expect(isValidSettings({ workTime: 25, breakTime: 61 })).toBe(false);
    expect(isValidSettings({ workTime: 0, breakTime: 5 })).toBe(false);
    expect(isValidSettings({ workTime: 25.5, breakTime: 5 })).toBe(false);
  });

  it('keeps a valid half when the other one is corrupt', () => {
    localStorage.setItem('growthtimer.settings', JSON.stringify({ workTime: 30, breakTime: -1 }));

    expect(loadSettings()).toEqual({ workTime: 30, breakTime: DEFAULT_SETTINGS.breakTime });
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
    expect(() => saveSettings({ workTime: 25, breakTime: 5 })).not.toThrow();
    expect(() => savePendingSession(60)).not.toThrow();
    expect(() => clearPendingSession()).not.toThrow();
  });
});
