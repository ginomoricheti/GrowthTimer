import { describe, expect, it } from 'vitest';
import { projectLayers, withAlpha } from './radar';

const total = [1, 2, 3].map((id) => ({ id, key: `k${id}`, name: `I${id}`, color: '#000', minutes: 0 }));
const row = (idProject: number, idIntelligence: number, minutes: number) => ({ idProject, idIntelligence, minutes });

describe('projectLayers', () => {
  it('aligns each project to the axes of the total, in its own colour', () => {
    const layers = projectLayers(
      total,
      [row(1, 3, 40), row(1, 1, 10), row(2, 2, 5)],
      [{ id: 1, name: 'Java', color: '#111111' }, { id: 2, name: 'Guitar', color: '#222222' }]
    );

    expect(layers).toEqual([
      { id: 1, name: 'Java', color: '#111111', minutes: [10, 0, 40] },
      { id: 2, name: 'Guitar', color: '#222222', minutes: [0, 5, 0] },
    ]);
  });

  it('puts the biggest project first', () => {
    const layers = projectLayers(total, [row(1, 1, 5), row(2, 1, 50)], [{ id: 1, name: 'A' }, { id: 2, name: 'B' }]);
    expect(layers.map((layer) => layer.id)).toEqual([2, 1]);
  });

  it('uses a neutral colour for a project without one and skips unknown projects and empty rows', () => {
    const layers = projectLayers(total, [row(1, 1, 5), row(9, 1, 5), row(1, 2, 0)], [{ id: 1, name: 'A', color: null }]);
    expect(layers).toEqual([{ id: 1, name: 'A', color: '#9CA3AF', minutes: [5, 0, 0] }]);
  });
});

describe('withAlpha', () => {
  it('adds an alpha to a hex colour and leaves other formats alone', () => {
    expect(withAlpha('#aabbcc', '33')).toBe('#aabbcc33');
    expect(withAlpha('rgb(1,2,3)', '33')).toBe('rgb(1,2,3)');
  });
});
