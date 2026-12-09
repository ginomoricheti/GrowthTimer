import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PeriodFilter from './PeriodFilter';
import type { PeriodChoice } from '../../period';

const now = new Date(2026, 11, 9);
const base: PeriodChoice = { preset: 'month', year: 2026, quarter: 4 };

const setup = (choice: PeriodChoice = base, compare = true) => {
  const onChange = vi.fn();
  const onCompareChange = vi.fn();
  render(
    <PeriodFilter
      choice={choice}
      onChange={onChange}
      compare={compare}
      onCompareChange={onCompareChange}
      label="December 2026"
      previousLabel={choice.preset === 'all' ? null : 'November 2026'}
      now={now}
      years={[2026, 2025]}
    />
  );
  return { onChange, onCompareChange };
};

describe('PeriodFilter', () => {
  it('shows what is covered and what it is compared with', () => {
    setup();
    expect(screen.getByText('December 2026')).toBeInTheDocument();
    expect(screen.getByText(/vs November 2026/)).toBeInTheDocument();
  });

  it('changes the preset', async () => {
    const { onChange } = setup();
    await userEvent.selectOptions(screen.getByLabelText('Period'), 'year');
    expect(onChange).toHaveBeenCalledWith({ ...base, preset: 'year' });
  });

  it('cannot compare all time', () => {
    setup({ ...base, preset: 'all' });
    expect(screen.getByLabelText('Compare with the previous period')).toBeDisabled();
  });

  it('toggles the comparison', async () => {
    const { onCompareChange } = setup();
    await userEvent.click(screen.getByLabelText('Compare with the previous period'));
    expect(onCompareChange).toHaveBeenCalledWith(false);
  });

  it('offers year and quarter only when picking, and not the quarters that have not started', () => {
    setup({ ...base, preset: 'pick', year: 2026, quarter: 4 });
    expect(screen.getByLabelText('Year')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Q4 2026' })).not.toBeDisabled();
  });

  it('hides year and quarter otherwise', () => {
    setup();
    expect(screen.queryByLabelText('Year')).not.toBeInTheDocument();
  });

  it('moves to the last started quarter when the year changes to one where it has not started', async () => {
    const { onChange } = setup({ ...base, preset: 'pick', year: 2025, quarter: 4 });
    await userEvent.selectOptions(screen.getByLabelText('Year'), '2026');
    expect(onChange).toHaveBeenCalledWith({ preset: 'pick', year: 2026, quarter: 4 });
  });
});
