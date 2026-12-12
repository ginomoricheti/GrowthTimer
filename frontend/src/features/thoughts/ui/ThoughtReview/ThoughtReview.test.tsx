import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'react-toastify';
import ThoughtReview from './ThoughtReview';

vi.mock('react-toastify', () => ({ toast: { error: vi.fn() } }));
const data = vi.hoisted(() => ({ thoughts: [] as { id: number; text: string; date: string }[], setStatus: vi.fn() }));
vi.mock('@/shared/context/AppDataContext', () => ({
  useThoughts: () => ({ thoughts: data.thoughts, setThoughtStatus: data.setStatus }),
}));

describe('ThoughtReview', () => {
  beforeEach(() => {
    data.thoughts = [
      { id: 1, text: 'reply to Ana', date: '' },
      { id: 2, text: 'look up X', date: '' },
    ];
    data.setStatus.mockReset().mockResolvedValue(undefined);
    vi.mocked(toast.error).mockClear();
  });

  it('shows nothing when no thought is open', () => {
    data.thoughts = [];
    const { container } = render(<ThoughtReview />);

    expect(container).toBeEmptyDOMElement();
  });

  it('lists every open thought', () => {
    render(<ThoughtReview />);

    expect(screen.getByText('reply to Ana')).toBeInTheDocument();
    expect(screen.getByText('look up X')).toBeInTheDocument();
  });

  it('marks one as done and lets another go', async () => {
    render(<ThoughtReview />);

    await userEvent.click(screen.getByRole('button', { name: 'Mark as done: reply to Ana' }));
    await userEvent.click(screen.getByRole('button', { name: 'Let go of: look up X' }));

    expect(data.setStatus).toHaveBeenNthCalledWith(1, 1, 'done');
    expect(data.setStatus).toHaveBeenNthCalledWith(2, 2, 'dropped');
  });

  it('keeps a thought untouched when it is left alone', () => {
    render(<ThoughtReview />);

    expect(data.setStatus).not.toHaveBeenCalled();
  });

  it('says so when the change cannot be saved', async () => {
    data.setStatus.mockRejectedValue({ kind: 'validation', message: 'That thought no longer exists.' });
    render(<ThoughtReview />);

    await userEvent.click(screen.getByRole('button', { name: 'Mark as done: reply to Ana' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('That thought no longer exists.'));
  });
});
