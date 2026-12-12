import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import EstimateAccuracy from './EstimateAccuracy';

const item = (id: number, name: string, samples: number, estimatedMinutes: number, actualMinutes: number) => ({
  id, name, samples, estimatedMinutes, actualMinutes,
});

describe('EstimateAccuracy', () => {
  it('shows how far off the estimates are once there are enough sessions', () => {
    render(
      <EstimateAccuracy
        data={{ byProject: [item(1, 'Java', 8, 200, 280)], byCategory: [item(4, 'Studies', 8, 200, 280)] }}
      />
    );

    const projects = within(screen.getByRole('region', { name: 'By project' }));
    expect(projects.getByText('Java')).toBeInTheDocument();
    expect(projects.getByText('takes 1.4× your estimate')).toBeInTheDocument();
    expect(projects.getByText('8 sessions')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'By category' })).toBeInTheDocument();
  });

  it('shows nothing about a project below the minimum sample', () => {
    render(<EstimateAccuracy data={{ byProject: [item(1, 'Java', 4, 200, 280)], byCategory: [] }} />);

    expect(screen.queryByText('Java')).not.toBeInTheDocument();
    expect(screen.getByText(/Estimate a block before you start it/)).toBeInTheDocument();
  });

  it('explains how to get a result when nothing has been estimated yet', () => {
    render(<EstimateAccuracy data={{ byProject: [], byCategory: [] }} />);

    expect(screen.getByText(/5 estimated sessions/)).toBeInTheDocument();
  });

  it('copes with the numbers not having arrived yet', () => {
    render(<EstimateAccuracy data={undefined} />);

    expect(screen.getByText(/Estimate a block/)).toBeInTheDocument();
  });
});
