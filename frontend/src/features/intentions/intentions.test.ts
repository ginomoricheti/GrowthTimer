import { describe, expect, it } from 'vitest';
import { splitByDay } from './intentions';

const intention = (id: number, day: string) => ({ id, text: `i${id}`, day });

describe('splitByDay', () => {
  it('separates today from the days before it, keeping the order', () => {
    const { today, earlier } = splitByDay(
      [intention(1, '2026-12-10'), intention(2, '2026-12-11'), intention(3, '2026-12-12'), intention(4, '2026-12-12')],
      '2026-12-12'
    );

    expect(earlier.map((i) => i.id)).toEqual([1, 2]);
    expect(today.map((i) => i.id)).toEqual([3, 4]);
  });

  it('is two empty lists when there is nothing', () => {
    expect(splitByDay([], '2026-12-12')).toEqual({ today: [], earlier: [] });
  });

  it('does not call earlier what is for a later day', () => {
    expect(splitByDay([intention(1, '2026-12-13')], '2026-12-12').today).toHaveLength(1);
  });
});
