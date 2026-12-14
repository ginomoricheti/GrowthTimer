import { createRef } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'react-toastify';
import ThoughtCapture from './ThoughtCapture';

vi.mock('react-toastify', () => ({ toast: { error: vi.fn() } }));
const createThought = vi.hoisted(() => vi.fn());
const thoughts = vi.hoisted(() => [] as { id: number; text: string; date: string }[]);
vi.mock('@/shared/context/AppDataContext', () => ({ useThoughts: () => ({ thoughts, createThought }) }));

const setup = () => {
  const onCaptured = vi.fn();
  render(<ThoughtCapture inputRef={createRef<HTMLInputElement>()} onCaptured={onCaptured} />);
  return { onCaptured, field: screen.getByLabelText('Park a thought') };
};

describe('ThoughtCapture', () => {
  beforeEach(() => {
    thoughts.length = 0;
    createThought.mockReset().mockImplementation(async (text: string) => ({ id: 3, text, date: '' }));
    vi.mocked(toast.error).mockClear();
  });

  it('parks the thought on Enter, empties the field and keeps the cursor in it', async () => {
    const { onCaptured, field } = setup();

    await userEvent.type(field, '  look up the invoice {Enter}');

    expect(createThought).toHaveBeenCalledWith('look up the invoice');
    await waitFor(() => expect(onCaptured).toHaveBeenCalledWith({ id: 3, text: 'look up the invoice', date: '' }));
    expect(field).toHaveValue('');
    expect(field).toHaveFocus();
  });

  it('ignores a blank line', async () => {
    const { onCaptured, field } = setup();

    await userEvent.type(field, '   {Enter}');

    expect(createThought).not.toHaveBeenCalled();
    expect(onCaptured).not.toHaveBeenCalled();
  });

  it('keeps what was typed and says so when saving fails', async () => {
    createThought.mockRejectedValue({ kind: 'internal', message: 'disk full' });
    const { onCaptured, field } = setup();

    await userEvent.type(field, 'call back{Enter}');

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('disk full'));
    expect(field).toHaveValue('call back');
    expect(onCaptured).not.toHaveBeenCalled();
  });

  it('does not save the same line twice while it is being saved', async () => {
    createThought.mockImplementation(() => new Promise(() => {}));
    const { field } = setup();

    await userEvent.type(field, 'once{Enter}{Enter}');

    expect(createThought).toHaveBeenCalledTimes(1);
  });

  it('leaves the field on Escape, so the timer shortcuts work again', async () => {
    const { field } = setup();
    await userEvent.click(field);

    await userEvent.keyboard('{Escape}');

    expect(field).not.toHaveFocus();
  });

  it('lists what is parked and says so when nothing is', () => {
    const { unmount } = render(<ThoughtCapture inputRef={createRef<HTMLInputElement>()} onCaptured={vi.fn()} />);
    expect(screen.getByText('Nothing parked yet.')).toBeInTheDocument();
    unmount();

    thoughts.push({ id: 1, text: 'check the invoice', date: '' });
    render(<ThoughtCapture inputRef={createRef<HTMLInputElement>()} onCaptured={vi.fn()} />);
    expect(screen.getByText('check the invoice')).toBeInTheDocument();
    expect(screen.queryByText('Nothing parked yet.')).not.toBeInTheDocument();
  });
});
