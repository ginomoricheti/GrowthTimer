import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DayDetails from './DayDetails';
import type { DaySummary } from './aggregate';

const busyDay: DaySummary = {
  date: '2025-08-27',
  minutes: 150,
  projects: [
    { project: 'Java', minutes: 120 },
    { project: 'Guitar', minutes: 30 },
  ],
  entries: [
    { at: new Date(2025, 7, 27, 9, 0), minutes: 120, taskName: 'Study' },
    { at: new Date(2025, 7, 27, 18, 0), minutes: 30, taskName: null },
  ],
  mainProject: 'Java',
};

const emptyDay: DaySummary = { date: '2025-08-28', minutes: 0, projects: [], entries: [], mainProject: null };

describe('DayDetails', () => {
  it('shows nothing while no day is selected', () => {
    render(<DayDetails day={null} onClose={vi.fn()} />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the date, the total, the projects and every session', async () => {
    render(<DayDetails day={busyDay} onClose={vi.fn()} />);

    const dialog = await screen.findByRole('dialog', { name: 'Daily activity' });
    expect(dialog).toHaveTextContent('Wednesday, August 27, 2025');
    expect(dialog).toHaveTextContent('2h 30m');
    const projects = within(screen.getByRole('heading', { name: 'Projects' }).closest('section')!);
    expect(projects.getByText('Java').closest('li')).toHaveTextContent('2h');
    expect(projects.getByText('Guitar').closest('li')).toHaveTextContent('30m');
    const sessions = within(screen.getByRole('heading', { name: 'Sessions' }).closest('section')!);
    expect(sessions.getByText('Study').closest('li')).toHaveTextContent('2h');
    expect(sessions.getByText('—').closest('li')).toHaveTextContent('30m'); // a session without a task
    expect(dialog).toHaveTextContent('Main project: Java');
  });

  it('says so when nothing was recorded', async () => {
    render(<DayDetails day={emptyDay} onClose={vi.fn()} />);

    expect(await screen.findByText('No activity recorded')).toBeInTheDocument();
    expect(screen.queryByText('Projects')).not.toBeInTheDocument();
  });

  it('closes from the button and with Escape', async () => {
    const onClose = vi.fn();
    render(<DayDetails day={busyDay} onClose={onClose} />);

    await userEvent.click(await screen.findByRole('button', { name: 'Close' }));
    await userEvent.keyboard('{Escape}');

    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
