import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import BreakTip from './BreakTip';
import { BREAK_TIPS } from '../../tips';

describe('BreakTip', () => {
  it('shows one of the tips and reports which', () => {
    const onShow = vi.fn();
    render(<BreakTip previous={null} onShow={onShow} />);

    const shown = screen.getByRole('note').textContent!;
    expect(BREAK_TIPS).toContain(shown);
    expect(onShow).toHaveBeenCalledWith(shown);
  });

  it('is never the tip of the last break', () => {
    for (let i = 0; i < 30; i++) {
      const { unmount } = render(<BreakTip previous={BREAK_TIPS[0]} onShow={vi.fn()} />);
      expect(screen.getByRole('note')).not.toHaveTextContent(BREAK_TIPS[0]);
      unmount();
    }
  });

  it('keeps its tip while it stays on screen', () => {
    const { rerender } = render(<BreakTip previous={null} onShow={vi.fn()} />);
    const shown = screen.getByRole('note').textContent;

    rerender(<BreakTip previous="something else" onShow={vi.fn()} />);

    expect(screen.getByRole('note')).toHaveTextContent(shown!);
  });
});
