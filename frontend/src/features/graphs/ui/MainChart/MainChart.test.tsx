import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import MainChart from './MainChart';
import type { ProjectSummaryItemGet } from '@/shared/types';

const barProps = vi.hoisted(() => ({ current: undefined as undefined | { data: { labels: string[]; datasets: { data: number[]; backgroundColor: string[] }[] } } }));
vi.mock('react-chartjs-2', () => ({
  Bar: (props: NonNullable<typeof barProps.current>) => {
    barProps.current = props;
    return null;
  },
}));

const row = (id: number, projectName: string, color: string | null, totalMinutes: number): ProjectSummaryItemGet => ({
  id,
  projectName,
  color,
  totalMinutes,
  uniqueTasks: 1,
});

describe('MainChart', () => {
  it('colours each bar with the colour of its own project, whatever the order', () => {
    // The report is sorted by minutes, which is not the order projects were created in.
    render(<MainChart data={[row(2, 'Guitar', '#222222', 120), row(1, 'Java', '#111111', 60)]} />);

    const { labels, datasets } = barProps.current!.data;
    expect(labels).toEqual(['Guitar', 'Java']);
    expect(datasets[0].backgroundColor).toEqual(['#222222', '#111111']);
    expect(datasets[0].data).toEqual([2, 1]);
  });

  it('falls back to a neutral colour for a project without one', () => {
    render(<MainChart data={[row(1, 'Java', null, 60)]} />);

    expect(barProps.current!.data.datasets[0].backgroundColor).toEqual(['#9CA3AF']);
  });
});
