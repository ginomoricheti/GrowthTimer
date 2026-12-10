import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { PomodoroRecordGet } from '@/shared/types';
import HeatMap from './HeatMap';
import { cellPosition } from './layout';

vi.mock('@/shared/context/AppDataContext', () => ({
  useProjects: () => ({ projects: [] }),
  useTasks: () => ({ tasks: [] }),
  usePomodoros: () => ({ updatePomodoro: vi.fn(), deletePomodoro: vi.fn() }),
}));

const data = [
  { id: 1, date: '2025-08-27 09:00:00', minutes: 45, projectId: 1, project: 'Java', task: { id: 1, name: 'Study', totalTimeMinutes: 0 } },
] as PomodoroRecordGet[];

const status = () => screen.getByRole('status');
const heatmap = () => screen.getByRole('application', { name: /Activity heatmap for 2025/ });

describe('HeatMap', () => {
  beforeEach(() => {
    // Only the clock: "today" is Aug 27, 2025. jsdom has no canvas, so the drawing is skipped.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2025, 7, 27, 12));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('can be reached with the keyboard and says which day is focused', async () => {
    render(<HeatMap data={data} />);

    await userEvent.tab();

    expect(heatmap()).toHaveFocus();
    expect(status()).toHaveTextContent('Wednesday, August 27, 2025: 45m');
  });

  it('moves between days with the arrow keys and reports days without activity', async () => {
    render(<HeatMap data={data} />);
    await userEvent.tab();

    await userEvent.keyboard('{ArrowRight}');
    expect(status()).toHaveTextContent('Wednesday, September 3, 2025: no activity');

    await userEvent.keyboard('{ArrowDown}');
    expect(status()).toHaveTextContent('Thursday, September 4, 2025: no activity');

    await userEvent.keyboard('{Home}');
    expect(status()).toHaveTextContent('Wednesday, January 1, 2025');
  });

  it('opens the details of the focused day with Enter', async () => {
    render(<HeatMap data={data} />);
    await userEvent.tab();

    await userEvent.keyboard('{Enter}');

    const dialog = await screen.findByRole('dialog', { name: 'Daily activity' });
    expect(dialog).toHaveTextContent('Wednesday, August 27, 2025');
    expect(dialog).toHaveTextContent('45m');
  });

  it('opens the details of a day that is clicked', async () => {
    render(<HeatMap data={data} />);

    const { x, y } = cellPosition(new Date(2025, 7, 27));
    fireEvent.click(heatmap(), { clientX: x + 2, clientY: y + 2 });

    expect(await screen.findByRole('dialog', { name: 'Daily activity' })).toHaveTextContent('August 27, 2025');
  });

  it('ignores a click between cells', () => {
    render(<HeatMap data={data} />);

    fireEvent.click(heatmap(), { clientX: 2, clientY: 2 });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
