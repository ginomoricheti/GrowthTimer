import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ShortcutField from './ShortcutField';

const Harness = ({ initial = '' }: { initial?: string }) => {
  const [value, setValue] = useState(initial);
  return <ShortcutField value={value} onChange={setValue} />;
};

const field = () => screen.getByLabelText(/Start \/ pause from any app/);
const press = (init: KeyboardEventInit) => fireEvent.keyDown(field(), init);

describe('ShortcutField', () => {
  it('is off to begin with and says how to set it', async () => {
    render(<Harness />);

    expect(field()).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Clear' })).toBeDisabled();
    await userEvent.click(field());
    expect(screen.getByText(/Press Ctrl, Alt or Cmd together with a key/)).toBeInTheDocument();
  });

  it('records the combination pressed', () => {
    render(<Harness />);

    press({ code: 'KeyP', key: 'p', ctrlKey: true, altKey: true });

    expect(field()).toHaveValue('Ctrl+Alt+P');
  });

  it('does not take a key without Ctrl, Alt or Cmd, nor a modifier alone', () => {
    render(<Harness initial="Ctrl+Alt+P" />);

    press({ code: 'KeyP', key: 'p' });
    press({ code: 'ControlLeft', key: 'Control', ctrlKey: true });

    expect(field()).toHaveValue('Ctrl+Alt+P');
  });

  it('turns it off with Backspace or the Clear button', async () => {
    const { unmount } = render(<Harness initial="Ctrl+Alt+P" />);
    press({ code: 'Backspace', key: 'Backspace' });
    expect(field()).toHaveValue('');
    unmount();

    render(<Harness initial="Ctrl+Alt+P" />);
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(field()).toHaveValue('');
  });

  it('lets Tab and Escape leave the field instead of recording them', async () => {
    render(<Harness initial="Ctrl+Alt+P" />);
    await userEvent.click(field());

    await userEvent.keyboard('{Escape}');
    expect(field()).not.toHaveFocus();
    expect(field()).toHaveValue('Ctrl+Alt+P');

    await userEvent.click(field());
    await userEvent.tab();
    expect(field()).toHaveValue('Ctrl+Alt+P');
  });
});
