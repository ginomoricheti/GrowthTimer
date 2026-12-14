import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { openUrl } from '@tauri-apps/plugin-opener';
import { toast } from 'react-toastify';
import AboutLinks from './AboutLinks';

vi.mock('@tauri-apps/plugin-opener', () => ({ openUrl: vi.fn() }));
vi.mock('react-toastify', () => ({ toast: { error: vi.fn() } }));

describe('AboutLinks', () => {
  beforeEach(() => vi.clearAllMocks());

  it('opens the project page in the browser', async () => {
    render(<AboutLinks />);

    await userEvent.click(screen.getByRole('button', { name: 'Project page on GitHub' }));

    expect(openUrl).toHaveBeenCalledWith('https://github.com/ginomoricheti/GrowthTimer');
  });

  it('says so when a link cannot be opened', async () => {
    vi.mocked(openUrl).mockRejectedValue({ kind: 'internal', message: 'no browser' });
    render(<AboutLinks />);

    await userEvent.click(screen.getByRole('button', { name: 'Author on Reddit' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('The link could not be opened: no browser'));
  });
});
