import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoadStatus from './LoadStatus';

const appData = vi.hoisted(() => ({ loading: false, error: null as string | null, refresh: vi.fn() }));
vi.mock('@/shared/context/AppDataContext', () => ({ useAppData: () => appData }));

describe('LoadStatus', () => {
  beforeEach(() => Object.assign(appData, { loading: false, error: null, refresh: vi.fn() }));

  it('stays out of the way while the data loads (the skeletons show the wait)', () => {
    appData.loading = true;
    const { container } = render(<LoadStatus />);

    expect(container).toBeEmptyDOMElement();
  });

  it('shows nothing once loaded successfully', () => {
    const { container } = render(<LoadStatus />);

    expect(container).toBeEmptyDOMElement();
  });

  it('shows the load error and retries on request', async () => {
    appData.error = 'database is locked';
    render(<LoadStatus />);

    expect(screen.getByRole('alert')).toHaveTextContent('database is locked');
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(appData.refresh).toHaveBeenCalledTimes(1);
  });
});
