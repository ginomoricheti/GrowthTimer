import { describe, expect, it } from 'vitest';
import { moveFocus } from './navigation';

describe('moveFocus', () => {
  it('steps a day with Up/Down and a week with Left/Right', () => {
    expect(moveFocus('2025-08-27', 'ArrowDown', 2025)).toBe('2025-08-28');
    expect(moveFocus('2025-08-27', 'ArrowUp', 2025)).toBe('2025-08-26');
    expect(moveFocus('2025-08-27', 'ArrowRight', 2025)).toBe('2025-09-03');
    expect(moveFocus('2025-08-27', 'ArrowLeft', 2025)).toBe('2025-08-20');
  });

  it('crosses month ends correctly', () => {
    expect(moveFocus('2025-01-31', 'ArrowDown', 2025)).toBe('2025-02-01');
    expect(moveFocus('2025-03-01', 'ArrowUp', 2025)).toBe('2025-02-28');
    expect(moveFocus('2024-02-28', 'ArrowDown', 2024)).toBe('2024-02-29'); // leap year
  });

  it('jumps to the first and last day of the year', () => {
    expect(moveFocus('2025-08-27', 'Home', 2025)).toBe('2025-01-01');
    expect(moveFocus('2025-08-27', 'End', 2025)).toBe('2025-12-31');
  });

  it('does not leave the year', () => {
    expect(moveFocus('2025-12-31', 'ArrowDown', 2025)).toBeNull();
    expect(moveFocus('2025-12-28', 'ArrowRight', 2025)).toBeNull();
    expect(moveFocus('2025-01-01', 'ArrowUp', 2025)).toBeNull();
    expect(moveFocus('2025-01-03', 'ArrowLeft', 2025)).toBeNull();
  });

  it('ignores keys that do not move', () => {
    expect(moveFocus('2025-08-27', 'a', 2025)).toBeNull();
    expect(moveFocus('2025-08-27', 'Tab', 2025)).toBeNull();
  });
});
