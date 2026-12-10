import { describe, expect, it, vi } from 'vitest';
import { drawHeatMap } from './canvas';

const fakeCanvas = (ctx: Record<string, unknown>) =>
  ({ getContext: () => ({ scale: vi.fn(), fillRect: vi.fn(), fillText: vi.fn(), beginPath: vi.fn(), fill: vi.fn(), stroke: vi.fn(), ...ctx }) }) as unknown as HTMLCanvasElement;

describe('drawHeatMap', () => {
  it('paints with rect when the WebView has no roundRect, instead of throwing', () => {
    const rect = vi.fn();
    const canvas = fakeCanvas({ rect });

    expect(() => drawHeatMap(canvas, [{ date: '2025-01-01', minutes: 30, x: 25, y: 47 }], null)).not.toThrow();
    expect(rect).toHaveBeenCalled();
  });

  it('uses roundRect when it exists', () => {
    const roundRect = vi.fn();
    const rect = vi.fn();
    drawHeatMap(fakeCanvas({ roundRect, rect }), [{ date: '2025-01-01', minutes: 30, x: 25, y: 47 }], null);

    expect(roundRect).toHaveBeenCalled();
    expect(rect).not.toHaveBeenCalled();
  });
});
