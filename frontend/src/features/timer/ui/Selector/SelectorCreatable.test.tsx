import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SelectorCreatable, { type OptionType } from './SelectorCreatable';

type Item = { id: number; name: string };
const items: Item[] = [
  { id: 1, name: 'Study' },
  { id: 2, name: 'Read' },
];
const toOption = (item: Item): OptionType => ({ value: item.id, label: item.name });

const setup = (props: { creatable?: boolean; valueId?: number } = {}) => {
  const onChange = vi.fn();
  render(<SelectorCreatable label="Task" items={items} mapItem={toOption} onChange={onChange} {...props} />);
  return { onChange, input: screen.getByRole('combobox') };
};

describe('SelectorCreatable', () => {
  it('reports the id of the chosen option', async () => {
    const { onChange, input } = setup();

    await userEvent.click(input);
    await userEvent.click(await screen.findByText('Read'));

    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('shows the option matching valueId as selected', () => {
    setup({ valueId: 1 });

    expect(screen.getByText('Study')).toBeInTheDocument();
  });

  it('reports a typed new option as (-1, label) when creatable', async () => {
    const { onChange, input } = setup();

    await userEvent.type(input, 'Writing{Enter}');

    expect(onChange).toHaveBeenCalledWith(-1, 'Writing');
  });

  it('does not offer to create anything when not creatable', async () => {
    const { onChange, input } = setup({ creatable: false });

    await userEvent.type(input, 'Writing{Enter}');

    expect(screen.getByText('No options')).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('reports 0 when the selection is cleared', async () => {
    const { onChange, input } = setup({ valueId: 1 });

    await userEvent.click(input);
    await userEvent.keyboard('{Backspace}');

    expect(onChange).toHaveBeenCalledWith(0);
  });
});
