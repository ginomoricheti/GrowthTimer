import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ConfirmDialog from './ConfirmDialog';

const setup = (props: { onDismiss?: () => void } = {}) => {
  const save = vi.fn();
  const discard = vi.fn();
  render(
    <ConfirmDialog
      isOpen
      title="Unsaved work"
      message="You have 12 minutes."
      actions={[
        { label: 'Save', onClick: save, tone: 'primary' },
        { label: 'Discard', onClick: discard, tone: 'danger' },
      ]}
      {...props}
    />
  );
  return { save, discard };
};

describe('ConfirmDialog', () => {
  it('shows the title, the message and every action', async () => {
    setup();

    expect(await screen.findByRole('dialog', { name: 'Unsaved work' })).toHaveTextContent('You have 12 minutes.');
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Discard' })).toBeInTheDocument();
  });

  it('runs only the action that was clicked', async () => {
    const { save, discard } = setup();

    await userEvent.click(await screen.findByRole('button', { name: 'Discard' }));

    expect(discard).toHaveBeenCalledTimes(1);
    expect(save).not.toHaveBeenCalled();
  });

  it('can be dismissed with Escape only when it allows it', async () => {
    const onDismiss = vi.fn();
    setup({ onDismiss });

    await screen.findByRole('dialog');
    await userEvent.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('ignores Escape when no way to dismiss is given', async () => {
    const { save, discard } = setup();

    await screen.findByRole('dialog');
    await userEvent.keyboard('{Escape}');

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
    expect(discard).not.toHaveBeenCalled();
  });
});
