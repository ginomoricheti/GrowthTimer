import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import IntelligenceWeights from './IntelligenceWeights';

const catalog = [
  { id: 1, key: 'linguistic', name: 'Linguistic', color: '#6366F1' },
  { id: 2, key: 'logical_mathematical', name: 'Logical-mathematical', color: '#3B82F6' },
  { id: 3, key: 'intrapersonal', name: 'Intrapersonal', color: '#8B5CF6' },
  { id: 4, key: 'musical', name: 'Musical', color: '#F59E0B' },
];
const w = (idIntelligence: number, weight: number) => ({ idIntelligence, weight });

const setup = (value = [w(1, 60), w(2, 40)], suggested?: ReturnType<typeof w>[]) => {
  const onChange = vi.fn();
  render(<IntelligenceWeights catalog={catalog} value={value} suggested={suggested} suggestedLabel="Studies" onChange={onChange} />);
  return { onChange };
};

describe('IntelligenceWeights', () => {
  it('shows each intelligence with its percent', () => {
    setup();
    expect(screen.getByRole('slider', { name: 'Linguistic weight' })).toHaveValue('60');
    expect(screen.getByText('40%')).toBeInTheDocument();
  });

  it('rebalances the others when a slider moves, so the total stays 100', () => {
    const { onChange } = setup();
    fireEvent.change(screen.getByRole('slider', { name: 'Linguistic weight' }), { target: { value: '75' } });
    expect(onChange).toHaveBeenCalledWith([w(1, 75), w(2, 25)]);
  });

  it('adds an intelligence up to three, then stops offering it', async () => {
    const { onChange } = setup();
    await userEvent.click(screen.getByRole('button', { name: '+ Add intelligence' }));
    const next = onChange.mock.calls[0][0];
    expect(next).toHaveLength(3);
    expect(next.reduce((sum: number, item: { weight: number }) => sum + item.weight, 0)).toBe(100);
  });

  it('does not offer a fourth one', () => {
    setup([w(1, 50), w(2, 30), w(3, 20)]);
    expect(screen.queryByRole('button', { name: '+ Add intelligence' })).not.toBeInTheDocument();
  });

  it('removes one, but never the last', async () => {
    const { onChange } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Remove Linguistic' }));
    expect(onChange).toHaveBeenCalledWith([w(2, 100)]);
  });

  it('disables removing and the slider when only one is left', () => {
    setup([w(2, 100)]);
    expect(screen.getByRole('button', { name: 'Remove Logical-mathematical' })).toBeDisabled();
    expect(screen.getByRole('slider', { name: 'Logical-mathematical weight' })).toBeDisabled();
  });

  it('does not list an intelligence already used by another row', () => {
    setup();
    const options = screen.getAllByRole('combobox')[0].querySelectorAll('option');
    expect([...options].map((option) => option.textContent)).toEqual(['Linguistic', 'Intrapersonal', 'Musical']);
  });

  it('offers the category defaults only when the weights differ', async () => {
    const suggested = [w(4, 100)];
    const { onChange } = setup([w(1, 60), w(2, 40)], suggested);
    await userEvent.click(screen.getByRole('button', { name: 'Use Studies defaults' }));
    expect(onChange).toHaveBeenCalledWith(suggested);
  });

  it('hides the reset when already on the defaults', () => {
    setup([w(1, 60), w(2, 40)], [w(2, 40), w(1, 60)]);
    expect(screen.queryByRole('button', { name: /defaults/ })).not.toBeInTheDocument();
  });
});
