import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'react-toastify';
import IntentionList from './IntentionList';

vi.mock('react-toastify', () => ({ toast: { error: vi.fn() } }));
vi.mock('../IntentionItems/IntentionItems', () => ({
  default: ({ intentions }: { intentions: { text: string }[] }) => <ul>{intentions.map((i) => <li key={i.text}>{i.text}</li>)}</ul>,
}));
const data = vi.hoisted(() => ({ intentions: [] as { id: number; text: string; day: string }[], create: vi.fn() }));
vi.mock('@/shared/context/AppDataContext', () => ({
  useIntentions: () => ({ intentions: data.intentions, createIntention: data.create }),
}));

describe('IntentionList', () => {
  beforeEach(() => {
    data.intentions = [];
    data.create.mockReset().mockResolvedValue({ id: 1, text: 'x', day: '' });
    vi.mocked(toast.error).mockClear();
  });

  it('adds an intention on Enter and empties the field', async () => {
    render(<IntentionList />);
    const field = screen.getByLabelText('Add an intention');

    await userEvent.type(field, '  finish the report {Enter}');

    expect(data.create).toHaveBeenCalledWith('finish the report');
    await waitFor(() => expect(field).toHaveValue(''));
  });

  it('ignores a blank line', async () => {
    render(<IntentionList />);

    await userEvent.type(screen.getByLabelText('Add an intention'), '   {Enter}');

    expect(data.create).not.toHaveBeenCalled();
  });

  it('keeps what was typed and says so when it cannot be saved', async () => {
    data.create.mockRejectedValue({ kind: 'internal', message: 'disk full' });
    render(<IntentionList />);
    const field = screen.getByLabelText('Add an intention');

    await userEvent.type(field, 'call back{Enter}');

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('disk full'));
    expect(field).toHaveValue('call back');
  });

  it('lists the open intentions, and nothing but the reminder when there are none', () => {
    const { rerender } = render(<IntentionList />);
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.getByText(/not deleted/)).toBeInTheDocument();

    data.intentions = [{ id: 1, text: 'finish the report', day: '2099-01-01' }];
    rerender(<IntentionList />);

    expect(screen.getByText('finish the report')).toBeInTheDocument();
  });
});
