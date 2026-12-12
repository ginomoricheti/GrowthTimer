import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { invoke } from '@tauri-apps/api/core';
import { toast } from 'react-toastify';
import FocusReport from './FocusReport';
import type { FocusReport as FocusReportData } from '@/shared/types';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const asked = vi.hoisted(() => ({ ranges: [] as { from: string; to: string }[] }));
const state = vi.hoisted(() => ({ value: { report: null, loading: false, error: null } as unknown }));
vi.mock('../../useFocusReport', () => ({
  useFocusReport: (from: string, to: string) => {
    asked.ranges.push({ from, to });
    return state.value;
  },
}));

const item = (id: number, name: string, minutes: number) => ({ id, name, minutes, previousMinutes: 0 });
const session = (note: string | null) => ({
  time: '09:30', project: 'Java', task: 'Study', minutes: 90, estimatedMinutes: null, note, thoughts: [],
});
const report = (overrides: Partial<FocusReportData> = {}): FocusReportData => ({
  from: '2026-12-06',
  to: '2026-12-12',
  previousFrom: '2026-11-29',
  previousTo: '2026-12-05',
  totalMinutes: 300,
  previousTotalMinutes: 200,
  sessionCount: 4,
  byProject: [item(1, 'Java', 200), item(2, 'Guitar', 100), item(3, 'Spanish', 50), item(4, 'Chess', 10)],
  byCategory: [item(4, 'Studies', 250)],
  byTask: [item(1, 'Study', 300)],
  days: [{ date: '2026-12-08', minutes: 90, sessions: [session('Chapter 3'), session(null)] }],
  ...overrides,
});
const show = (value: unknown) => {
  state.value = value;
};

describe('FocusReport', () => {
  beforeEach(() => {
    asked.ranges.length = 0;
    vi.mocked(invoke).mockReset();
    vi.mocked(toast.success).mockClear();
    vi.mocked(toast.error).mockClear();
  });

  it('starts with the last 7 days and asks for 30 when chosen', async () => {
    show({ report: report(), loading: false, error: null });
    render(<FocusReport />);
    const first = asked.ranges.at(-1)!;

    await userEvent.click(screen.getByRole('button', { name: 'Last 30 days' }));

    const second = asked.ranges.at(-1)!;
    expect(screen.getByRole('button', { name: 'Last 30 days' })).toHaveAttribute('aria-pressed', 'true');
    expect(first.to).toBe(second.to);
    const days = (new Date(second.to).getTime() - new Date(second.from).getTime()) / 86_400_000 + 1;
    expect(days).toBe(30);
  });

  it('shows the total, the change against the period before and the top areas', () => {
    show({ report: report(), loading: false, error: null });
    render(<FocusReport />);

    expect(screen.getByText('5h')).toBeInTheDocument();
    expect(screen.getByText(/4 sessions/)).toBeInTheDocument();
    expect(screen.getByText('▲ 50% against the previous 7 days')).toBeInTheDocument();
    const projects = within(screen.getByRole('region', { name: 'Top projects' }));
    expect(projects.getAllByRole('listitem')).toHaveLength(3); // the top three only
    expect(projects.getByText('3h 20m · 67%')).toBeInTheDocument();
    expect(projects.queryByText('Chess')).not.toBeInTheDocument();
  });

  it('says when there was nothing in the period before', () => {
    show({ report: report({ previousTotalMinutes: 0 }), loading: false, error: null });
    render(<FocusReport />);

    expect(screen.getByText('Nothing in the previous 7 days to compare with')).toBeInTheDocument();
  });

  it('lists the notes of the period and leaves out the sessions without one', () => {
    show({ report: report(), loading: false, error: null });
    render(<FocusReport />);

    const notes = within(screen.getByRole('region', { name: 'Notes of the period' }));
    expect(notes.getAllByRole('listitem')).toHaveLength(1);
    expect(notes.getByText('Chapter 3')).toBeInTheDocument();
    expect(notes.getByText('2026-12-08 · Java · Study')).toBeInTheDocument();
  });

  it('has no notes section when nobody wrote one', () => {
    show({ report: report({ days: [{ date: '2026-12-08', minutes: 90, sessions: [session(null)] }] }), loading: false, error: null });
    render(<FocusReport />);

    expect(screen.queryByRole('region', { name: 'Notes of the period' })).not.toBeInTheDocument();
  });

  it('says so when the period is empty', () => {
    show({ report: report({ sessionCount: 0, totalMinutes: 0, byProject: [], days: [] }), loading: false, error: null });
    render(<FocusReport />);

    expect(screen.getByText('No sessions in the last 7 days.')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Top projects' })).not.toBeInTheDocument();
  });

  it('shows the error of a report that could not be built', () => {
    show({ report: null, loading: false, error: 'The database is unavailable.' });
    render(<FocusReport />);

    expect(screen.getByRole('alert')).toHaveTextContent('The database is unavailable.');
    expect(screen.getByRole('button', { name: 'Export as Markdown' })).toBeDisabled();
  });

  describe('export', () => {
    it('asks the backend for the period shown and says where it was saved', async () => {
      show({ report: report(), loading: false, error: null });
      vi.mocked(invoke).mockResolvedValue('C:/docs/focus.md');
      render(<FocusReport />);
      const { from, to } = asked.ranges.at(-1)!;

      await userEvent.click(screen.getByRole('button', { name: 'Export as Markdown' }));

      expect(invoke).toHaveBeenCalledWith('export_focus_markdown', { from, to });
      await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Report exported to C:/docs/focus.md'));
    });

    it('says nothing when the user cancels the dialog', async () => {
      show({ report: report(), loading: false, error: null });
      vi.mocked(invoke).mockResolvedValue(null);
      render(<FocusReport />);

      await userEvent.click(screen.getByRole('button', { name: 'Export as Markdown' }));

      await waitFor(() => expect(screen.getByRole('button', { name: 'Export as Markdown' })).toBeEnabled());
      expect(toast.success).not.toHaveBeenCalled();
      expect(toast.error).not.toHaveBeenCalled();
    });

    it('shows the error when saving fails', async () => {
      show({ report: report(), loading: false, error: null });
      vi.mocked(invoke).mockRejectedValue({ kind: 'internal', message: 'disk full' });
      render(<FocusReport />);

      await userEvent.click(screen.getByRole('button', { name: 'Export as Markdown' }));

      await waitFor(() => expect(toast.error).toHaveBeenCalledWith('disk full'));
    });
  });
});
