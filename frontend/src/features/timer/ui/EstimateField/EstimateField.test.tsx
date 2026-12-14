import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import EstimateField from './EstimateField';

const Harness = ({ pomodoroMinutes = 50 }: { pomodoroMinutes?: number }) => {
  const [pomodoros, setPomodoros] = useState(0);
  return <EstimateField pomodoros={pomodoros} pomodoroMinutes={pomodoroMinutes} onChange={setPomodoros} />;
};

const more = () => userEvent.click(screen.getByRole('button', { name: 'More pomodoros' }));
const fewer = () => userEvent.click(screen.getByRole('button', { name: 'Fewer pomodoros' }));

describe('EstimateField', () => {
  it('is optional: it starts without an estimate and cannot go below none', () => {
    render(<Harness />);

    expect(screen.getByTestId('pomodoro-count')).toHaveTextContent('–');
    expect(screen.getByRole('button', { name: 'Fewer pomodoros' })).toBeDisabled();
    expect(screen.queryByText(/=/)).not.toBeInTheDocument();
  });

  it('works out the time from the length of the current pomodoro', async () => {
    render(<Harness pomodoroMinutes={50} />);

    await more();
    expect(screen.getByText('× 50 min = 50m')).toBeInTheDocument();
    expect(screen.getByText('pomodoro')).toBeInTheDocument();

    await more();
    await more();
    expect(screen.getByTestId('pomodoro-count')).toHaveTextContent('3');
    expect(screen.getByText('× 50 min = 2h 30m')).toBeInTheDocument();
  });

  it('goes back to no estimate by stepping down', async () => {
    render(<Harness />);

    await more();
    await fewer();

    expect(screen.getByTestId('pomodoro-count')).toHaveTextContent('–');
  });

  it('stops at what fits in a day', async () => {
    render(<Harness pomodoroMinutes={720} />);

    await more();
    await more();

    expect(screen.getByRole('button', { name: 'More pomodoros' })).toBeDisabled();
  });
});
