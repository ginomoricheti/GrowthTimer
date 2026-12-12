import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import TimeOfDayHeatmap from './TimeOfDayHeatmap';

describe('TimeOfDayHeatmap', () => {
  it('says so when the period has no sessions', () => {
    render(<TimeOfDayHeatmap cells={[]} />);

    expect(screen.getByText('No sessions in this period.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('has a row for each weekday and a cell for each hour', () => {
    render(<TimeOfDayHeatmap cells={[{ weekday: 0, hour: 9, minutes: 55, sessions: 2 }]} />);

    expect(screen.getAllByRole('row')).toHaveLength(8); // header + 7 weekdays
    expect(screen.getByRole('rowheader', { name: 'Mon' })).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'Sun' })).toBeInTheDocument();
    expect(screen.getAllByLabelText(/^Monday /)).toHaveLength(24);
  });

  it('describes each cell with its weekday, hour and time worked', () => {
    render(
      <TimeOfDayHeatmap
        cells={[
          { weekday: 0, hour: 9, minutes: 55, sessions: 2 },
          { weekday: 6, hour: 22, minutes: 120, sessions: 1 },
        ]}
      />
    );

    expect(screen.getByLabelText('Monday 9:00: 55m')).toBeInTheDocument();
    expect(screen.getByLabelText('Sunday 22:00: 2h')).toBeInTheDocument();
    expect(screen.getByLabelText('Tuesday 9:00: no work')).toBeInTheDocument();
  });

  it('shades the busiest hour fully and an idle one not at all', () => {
    render(<TimeOfDayHeatmap cells={[{ weekday: 0, hour: 9, minutes: 60, sessions: 1 }]} />);

    expect(screen.getByLabelText('Monday 9:00: 1h').style.getPropertyValue('--level')).toBe('1');
    expect(screen.getByLabelText('Monday 10:00: no work').style.getPropertyValue('--level')).toBe('0');
  });
});
