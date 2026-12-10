import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import SettingsPopup from './SettingsPopup';

vi.mock('react-toastify', () => ({ toast: { warning: vi.fn() } }));
vi.mock('@/shared/theme/ThemeSelector', () => ({ default: () => null }));

const props = { onClose: vi.fn(), onSave: vi.fn() };

describe('SettingsPopup', () => {
  it('shows nothing while closed', () => {
    render(<SettingsPopup isOpen={false} currentWorkTime={50} currentBreakTime={10} {...props} />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('starts from the current lengths every time it opens, even if they changed meanwhile', () => {
    const { rerender } = render(<SettingsPopup isOpen currentWorkTime={50} currentBreakTime={10} {...props} />);
    expect(screen.getByLabelText(/Work time/)).toHaveValue(50);

    rerender(<SettingsPopup isOpen={false} currentWorkTime={50} currentBreakTime={10} {...props} />);
    // Changed from outside (the wheel over the timer) while the dialog was closed.
    rerender(<SettingsPopup isOpen={false} currentWorkTime={55} currentBreakTime={12} {...props} />);
    rerender(<SettingsPopup isOpen currentWorkTime={55} currentBreakTime={12} {...props} />);

    expect(screen.getByLabelText(/Work time/)).toHaveValue(55);
    expect(screen.getByLabelText(/Break time/)).toHaveValue(12);
  });
});
