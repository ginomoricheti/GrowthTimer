import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { invoke } from '@tauri-apps/api/core';
import TaskTimeline from './TaskTimeline';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));

const notes = [
  { id: 1, date: '2025-12-31 23:30:00', minutes: 20, project: 'Java', note: 'Read the spec' },
  { id: 2, date: '2026-02-01 10:00:00', minutes: 90, project: 'Java', note: 'Wired up the cache' },
];

describe('TaskTimeline', () => {
  // A block: vitest would call a returned function as the test's teardown.
  beforeEach(() => {
    vi.mocked(invoke).mockReset();
  });

  it('asks for the notes of that task and lists them in the order the backend gives (oldest first)', async () => {
    vi.mocked(invoke).mockResolvedValue(notes);

    render(<TaskTimeline taskId={4} taskName="Study" onClose={vi.fn()} />);

    const list = await screen.findByRole('list', { name: /Notes of Study, oldest first/ });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Read the spec');
    expect(items[0]).toHaveTextContent('December 31, 2025');
    expect(items[0]).toHaveTextContent('20m');
    expect(items[1]).toHaveTextContent('Wired up the cache');
    expect(items[1]).toHaveTextContent('1h 30m');
    expect(invoke).toHaveBeenCalledWith('get_task_notes', { taskId: 4 });
  });

  it('says so when the task has no notes yet', async () => {
    vi.mocked(invoke).mockResolvedValue([]);

    render(<TaskTimeline taskId={4} taskName="Study" onClose={vi.fn()} />);

    expect(await screen.findByText(/No notes for this task yet/)).toBeInTheDocument();
  });

  it('shows the error when the notes cannot be loaded', async () => {
    vi.mocked(invoke).mockRejectedValue({ kind: 'database', message: 'disk I/O error' });

    render(<TaskTimeline taskId={4} taskName="Study" onClose={vi.fn()} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('disk I/O error');
  });

  it('closes from the button', async () => {
    vi.mocked(invoke).mockResolvedValue(notes);
    const onClose = vi.fn();
    render(<TaskTimeline taskId={4} taskName="Study" onClose={onClose} />);

    await userEvent.click(await screen.findByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalled();
  });
});
