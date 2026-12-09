import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import SkillRadar from './SkillRadar';
import type { IntelligenceSummaryItem } from '@/shared/types';

const radar = vi.hoisted(() => ({
  props: undefined as undefined | { data: { labels: string[]; datasets: { label: string; data: number[] }[] } },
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
  it('has one axis per intelligence and two layers on the same axes', () => {
    const total = [item(1, 'Linguistic', 120), item(2, 'Spatial', 60)];
    const recent = [item(1, 'Linguistic', 30), item(2, 'Spatial', 0)];

    render(<SkillRadar total={total} recent={recent} recentLabel="Last 30 days" />);

    const { labels, datasets } = radar.props!.data;
    expect(labels).toEqual(['Linguistic', 'Spatial']);
    expect(datasets.map((d) => d.label)).toEqual(['All time', 'Last 30 days']);
    expect(datasets[0].data).toEqual([120, 60]);
    expect(datasets[1].data).toEqual([30, 0]);
  });

  it('treats an intelligence missing from the recent period as zero', () => {
    render(<SkillRadar total={[item(1, 'Linguistic', 120)]} recent={[]} recentLabel="Last 30 days" />);
    expect(radar.props!.data.datasets[1].data).toEqual([0]);
  });

  it('offers the same numbers as text for screen readers', () => {
    render(<SkillRadar total={[item(1, 'Linguistic', 150)]} recent={[]} recentLabel="Last 30 days" />);
    expect(screen.getByText('Linguistic: 2h 30m')).toBeInTheDocument();
  });

  it('invites the user to log a session when nothing has been worked yet', () => {
    render(<SkillRadar total={[item(1, 'Linguistic', 0)]} recent={[]} recentLabel="Last 30 days" />);
    expect(screen.getByText(/Log a session/)).toBeInTheDocument();
  });
});
