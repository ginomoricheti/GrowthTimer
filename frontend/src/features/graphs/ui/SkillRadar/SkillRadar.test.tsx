import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import SkillRadar from './SkillRadar';
import type { IntelligenceSummaryItem } from '@/shared/types';

type Dataset = { label: string; data: number[]; borderColor: string };
const radar = vi.hoisted(() => ({
  props: undefined as undefined | { data: { labels: string[]; datasets: Dataset[] } },
}));
vi.mock('react-chartjs-2', () => ({
  Radar: (props: NonNullable<typeof radar.props>) => {
    radar.props = props;
    return null;
  },
}));

const item = (id: number, name: string, minutes: number): IntelligenceSummaryItem => ({
  id,
  key: name.toLowerCase(),
  name,
  color: '#000000',
  minutes,
});

describe('SkillRadar', () => {
  it('draws the total as the outer polygon and each project inside it, in its own colour', () => {
    const total = [item(1, 'Linguistic', 120), item(2, 'Spatial', 60)];
    const projects = [
      { id: 1, name: 'Java', color: '#53ae5e', minutes: [100, 0] },
      { id: 2, name: 'Guitar', color: '#ef4444', minutes: [20, 60] },
    ];

    render(<SkillRadar total={total} projects={projects} />);

    const { labels, datasets } = radar.props!.data;
    expect(labels).toEqual(['Linguistic', 'Spatial']);
    expect(datasets.map((d) => d.label)).toEqual(['All projects', 'Java', 'Guitar']);
    expect(datasets[0].data).toEqual([120, 60]);
    expect(datasets[1].borderColor).toBe('#53ae5e');
    expect(datasets[2].borderColor).toBe('#ef4444');
    expect(datasets[2].data).toEqual([20, 60]);
  });

  it('offers the same numbers as text for screen readers', () => {
    render(<SkillRadar total={[item(1, 'Linguistic', 150)]} projects={[]} />);
    expect(screen.getByText('Linguistic: 2h 30m')).toBeInTheDocument();
  });

  it('invites the user to log a session when nothing has been worked yet', () => {
    render(<SkillRadar total={[item(1, 'Linguistic', 0)]} projects={[]} />);
    expect(screen.getByText(/Log a session/)).toBeInTheDocument();
  });

  it('adds the previous period as a muted polygon, aligned by intelligence, when comparing', () => {
    const total = [item(1, 'Linguistic', 120), item(2, 'Spatial', 60)];
    const before = [item(2, 'Spatial', 30), item(1, 'Linguistic', 90)];

    render(<SkillRadar total={total} projects={[]} previous={before} previousLabel="November 2026" />);

    const { datasets } = radar.props!.data;
    expect(datasets.map((d) => d.label)).toEqual(['All projects', 'November 2026']);
    expect(datasets[1].data).toEqual([90, 30]);
  });
});
