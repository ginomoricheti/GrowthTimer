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

describe('projectLayers with many projects', () => {
  const projects = [1, 2, 3, 4].map((id) => ({ id, name: `P${id}`, color: '#111111' }));
  const rows = [row(1, 1, 40), row(2, 1, 30), row(3, 1, 20), row(3, 2, 5), row(4, 3, 10)];

  it('keeps the biggest ones and adds up the rest as "Others"', () => {
    const layers = projectLayers(total, rows, projects, 2);

    expect(layers.map((layer) => layer.name)).toEqual(['P1', 'P2', 'Others']);
    expect(layers[2]).toEqual({ id: -1, name: 'Others', color: '#9CA3AF', minutes: [20, 5, 10] });
  });

  it('keeps every layer adding up to the total', () => {
    const layers = projectLayers(total, rows, projects, 2);
    const sums = total.map((_, axis) => layers.reduce((sum, layer) => sum + layer.minutes[axis], 0));
    expect(sums).toEqual([90, 5, 10]);
  });

  it('adds no "Others" when everything fits', () => {
    expect(projectLayers(total, rows, projects, 4).map((layer) => layer.name)).not.toContain('Others');
  });
});

describe('withAlpha', () => {
  it('adds an alpha to a hex colour and leaves other formats alone', () => {
    expect(withAlpha('#aabbcc', '33')).toBe('#aabbcc33');
    expect(withAlpha('rgb(1,2,3)', '33')).toBe('rgb(1,2,3)');
  });
});
