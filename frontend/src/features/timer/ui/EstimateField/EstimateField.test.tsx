import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import EstimateField from './EstimateField';
import { parseEstimate } from '@/shared/utils/estimates';

const Harness = () => {
  const [value, setValue] = useState('');
  return (
    <>
      <EstimateField value={value} onChange={setValue} />
      <output data-testid="parsed">{String(parseEstimate(value))}</output>
    </>
  );
};

describe('EstimateField', () => {
  it('is optional: empty means no estimate', () => {
    render(<Harness />);

    expect(screen.getByLabelText('Estimate in minutes (optional)')).toHaveValue(null);
    expect(screen.getByTestId('parsed')).toHaveTextContent('undefined');
  });

  it('hands over the minutes typed', async () => {
    render(<Harness />);

    await userEvent.type(screen.getByLabelText('Estimate in minutes (optional)'), '45');

    expect(screen.getByTestId('parsed')).toHaveTextContent('45');
  });
});
