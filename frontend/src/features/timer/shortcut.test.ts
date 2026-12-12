import { describe, expect, it } from 'vitest';
import { acceleratorFromEvent } from './shortcut';

const press = (code: string, modifiers: Partial<Record<'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey', boolean>> = {}) =>
  acceleratorFromEvent({ code, ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, ...modifiers });

describe('acceleratorFromEvent', () => {
  it('writes the modifiers in a fixed order, then the key', () => {
    expect(press('KeyP', { ctrlKey: true, altKey: true })).toBe('Ctrl+Alt+P');
    expect(press('KeyP', { altKey: true, ctrlKey: true, shiftKey: true })).toBe('Ctrl+Alt+Shift+P');
    expect(press('KeyP', { metaKey: true, shiftKey: true })).toBe('Shift+Super+P');
  });

  it('names letters, digits, function keys and the keys around the text', () => {
    const ctrl = { ctrlKey: true };
    expect(press('KeyZ', ctrl)).toBe('Ctrl+Z');
    expect(press('Digit7', ctrl)).toBe('Ctrl+7');
    expect(press('F5', ctrl)).toBe('Ctrl+F5');
    expect(press('F24', ctrl)).toBe('Ctrl+F24');
    expect(press('Space', ctrl)).toBe('Ctrl+Space');
    expect(press('ArrowUp', ctrl)).toBe('Ctrl+Up');
    expect(press('PageDown', ctrl)).toBe('Ctrl+PageDown');
    expect(press('Delete', ctrl)).toBe('Ctrl+Delete');
  });

  it('is not a shortcut yet while only modifiers are held', () => {
    expect(press('ControlLeft', { ctrlKey: true })).toBeNull();
    expect(press('ShiftRight', { shiftKey: true })).toBeNull();
    expect(press('MetaLeft', { metaKey: true })).toBeNull();
  });

  it('needs Ctrl, Alt or Cmd: a key alone or with only Shift would be taken from every app', () => {
    expect(press('KeyP')).toBeNull();
    expect(press('KeyP', { shiftKey: true })).toBeNull();
    expect(press('F5')).toBeNull();
  });

  it('ignores keys the backend does not know', () => {
    expect(press('F25', { ctrlKey: true })).toBeNull();
    expect(press('F0', { ctrlKey: true })).toBeNull();
    expect(press('NumpadAdd', { ctrlKey: true })).toBeNull();
    expect(press('Enter', { ctrlKey: true })).toBeNull();
  });
});
