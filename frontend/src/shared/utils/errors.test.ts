import { describe, expect, it } from 'vitest';
import { getErrorMessage } from './errors';

describe('getErrorMessage', () => {
  it('uses the message of a backend AppError', () => {
    expect(getErrorMessage({ kind: 'validation', message: 'Project name cannot be empty.' })).toBe(
      'Project name cannot be empty.'
    );
  });

  it('uses plain string rejections (what Tauri sends for bad arguments)', () => {
    expect(getErrorMessage('invalid args `goal`: missing field `title`')).toBe(
      'invalid args `goal`: missing field `title`'
    );
  });

  it('uses the message of a regular Error', () => {
    expect(getErrorMessage(new Error('boom'))).toBe('boom');
  });

  it.each([undefined, null, 42, {}, { message: '' }, { message: 3 }, ''])(
    'falls back to a generic text for %j',
    value => {
      expect(getErrorMessage(value)).toBe('Something went wrong. Please try again.');
    }
  );
});
