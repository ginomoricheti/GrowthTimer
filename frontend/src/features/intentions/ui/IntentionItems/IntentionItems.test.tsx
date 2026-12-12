import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'react-toastify';
import IntentionItems from './IntentionItems';

vi.mock('react-toastify', () => ({ toast: { error: vi.fn() } }));
const actions = vi.hoisted(() => ({ setStatus: vi.fn(), carryOver: vi.fn() }));
vi.mock('@/shared/context/AppDataContext', () => ({
  useIntentions: () => ({ setIntentionStatus: actions.setStatus, carryOverIntention: actions.carryOver }),
}));

const today = '2026-12-12';
const items = [
  { id: 1, text: 'finish the report', day: '2026-12-12' },
  { id: 2, text: 'call the bank', day: '2026-12-10' },
];

describe('IntentionItems', () => {
  beforeEach(() => {
    actions.setStatus.mockReset().mockResolvedValue(undefined);
    actions.carryOver.mockReset().mockResolvedValue(undefined);
    vi.mocked(toast.error).mockClear();
  });

  it('lets any intention be done or let go', async () => {
    render(<IntentionItems intentions={items} today={today} />);

    await userEvent.click(screen.getByRole('button', { name: 'Mark as done: finish the report' }));
    await userEvent.click(screen.getByRole('button', { name: 'Let go of: finish the report' }));

    expect(actions.setStatus).toHaveBeenNthCalledWith(1, 1, 'done');
    expect(actions.setStatus).toHaveBeenNthCalledWith(2, 1, 'dropped');
  });

  it('offers to carry over only what was for an earlier day, and says from when', async () => {
    render(<IntentionItems intentions={items} today={today} />);

    expect(screen.queryByRole('button', { name: 'Carry over to today: finish the report' })).not.toBeInTheDocument();
    expect(screen.getByText('from 2026-12-10')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Carry over to today: call the bank' }));

    expect(actions.carryOver).toHaveBeenCalledWith(2);
  });

  it('says so when a decision cannot be saved', async () => {
    actions.carryOver.mockRejectedValue({ kind: 'validation', message: 'That intention no longer exists.' });
    render(<IntentionItems intentions={items} today={today} />);

    await userEvent.click(screen.getByRole('button', { name: 'Carry over to today: call the bank' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('That intention no longer exists.'));
  });
});
