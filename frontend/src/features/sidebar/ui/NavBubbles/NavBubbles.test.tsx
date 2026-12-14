import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { invoke } from '@tauri-apps/api/core';
import NavBubbles from './NavBubbles';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/plugin-opener', () => ({ openUrl: vi.fn() }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const restoreDatabase = vi.hoisted(() => vi.fn());
vi.mock('@/shared/context/AppDataContext', () => ({
  useAppData: () => ({ restoreDatabase }),
  useProjects: () => ({
    projects: [],
    activeProjects: [],
    createProject: vi.fn(),
    updateProject: vi.fn(),
    setProjectArchived: vi.fn(),
    deleteProject: vi.fn(),
  }),
  useGoals: () => ({ goals: [], createGoal: vi.fn(), updateGoal: vi.fn(), deleteGoal: vi.fn() }),
  useCategories: () => ({ categories: [] }),
  useIntelligenceCatalog: () => ({ intelligences: [], categoryDefaults: [] }),
}));

/** Every bubble keeps its actions in the page, so a test reaches them without hovering. */
const openSection = async (name: string) => {
  expect(screen.getByRole('region', { name })).toBeInTheDocument();
};

describe('NavBubbles', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(invoke).mockResolvedValue(null);
  });

  it('has a bubble for projects, goals and data', async () => {
    render(<NavBubbles />);

    for (const name of ['Projects', 'Goals', 'Data']) await openSection(name);
  });

  it('lists the data actions under Data', async () => {
    render(<NavBubbles />);

    await openSection('Data');

    for (const action of ['Export sessions (CSV)', 'Export sessions (JSON)', 'Back up database', 'Restore backup']) {
      expect(screen.getByRole('button', { name: action })).toBeInTheDocument();
    }
  });

  it('exports in the chosen format', async () => {
    render(<NavBubbles />);
    await openSection('Data');

    await userEvent.click(screen.getByRole('button', { name: 'Export sessions (JSON)' }));

    expect(invoke).toHaveBeenCalledWith('export_sessions', { format: 'json' });
  });

  it('backs up the database', async () => {
    render(<NavBubbles />);
    await openSection('Data');

    await userEvent.click(screen.getByRole('button', { name: 'Back up database' }));

    expect(invoke).toHaveBeenCalledWith('backup_database');
  });

  it('warns before restoring and does nothing if the user backs out', async () => {
    render(<NavBubbles />);
    await openSection('Data');

    await userEvent.click(screen.getByRole('button', { name: 'Restore backup' }));

    const dialog = await screen.findByRole('dialog', { name: 'Restore a backup?' });
    expect(dialog).toHaveTextContent('replaces ALL your current');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(restoreDatabase).not.toHaveBeenCalled();
  });

  it('restores only after it is confirmed', async () => {
    restoreDatabase.mockResolvedValue(null);
    render(<NavBubbles />);
    await openSection('Data');
    await userEvent.click(screen.getByRole('button', { name: 'Restore backup' }));

    await userEvent.click(await screen.findByRole('button', { name: 'Choose a backup…' }));

    await waitFor(() => expect(restoreDatabase).toHaveBeenCalledTimes(1));
  });

  it('opens the project popup from its section', async () => {
    render(<NavBubbles />);

    await openSection('Projects');
    await userEvent.click(screen.getByRole('button', { name: 'Create Project' }));

    expect(await screen.findByRole('dialog', { name: 'Create Project' })).toBeInTheDocument();
  });
});
