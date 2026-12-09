import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import KpiCard from './KpiCard';

describe('KpiCard', () => {
  it('shows no change when not comparing', () => {
    render(<KpiCard label="Time" value="2h" />);
    expect(screen.queryByText(/vs /)).not.toBeInTheDocument();
  });

  it('shows a rise and what it is against', () => {
    render(<KpiCard label="Time" value="2h" change={{ percent: 25, versus: 'November 2026' }} />);
    expect(screen.getByText(/▲ 25%/)).toBeInTheDocument();
    expect(screen.getByText(/vs November 2026/)).toBeInTheDocument();
  });

  it('shows a fall', () => {
    render(<KpiCard label="Time" value="1h" change={{ percent: -40, versus: 'Q3 2026' }} />);
    expect(screen.getByText(/▼ 40%/)).toBeInTheDocument();
  });

  it('says so when there is nothing to compare with', () => {
    render(<KpiCard label="Time" value="1h" change={{ percent: null, versus: 'Q3 2026' }} />);
    expect(screen.getByText(/No data before/)).toBeInTheDocument();
  });
});
