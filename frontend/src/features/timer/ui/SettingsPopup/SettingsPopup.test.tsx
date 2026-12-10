import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import SettingsPopup from './SettingsPopup';

vi.mock('react-toastify', () => ({ toast: { warning: vi.fn() } }));
vi.mock('@/shared/theme/ThemeSelector', () => ({ default: () => null }));

const props = { onClose: vi.fn(), onSave: vi.fn() };

describe('SettingsPopup', () => {
  it('shows nothing while closed', () => {
    render(<SettingsPopup isOpen={false} current={{ workTime: 50, breakTime: 10, wrapUpTime: 0 }} {...props} />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('starts from the current lengths every time it opens, even if they changed meanwhile', () => {
    const { rerender } = render(<SettingsPopup isOpen current={{ workTime: 50, breakTime: 10, wrapUpTime: 0 }} {...props} />);
    expect(screen.getByLabelText(/Work time/)).toHaveValue(50);

    rerender(<SettingsPopup isOpen={false} current={{ workTime: 50, breakTime: 10, wrapUpTime: 0 }} {...props} />);
    // Changed from outside (the wheel over the timer) while the dialog was closed.
    rerender(<SettingsPopup isOpen={false} current={{ workTime: 55, breakTime: 12, wrapUpTime: 30 }} {...props} />);
    rerender(<SettingsPopup isOpen current={{ workTime: 55, breakTime: 12, wrapUpTime: 30 }} {...props} />);

    expect(screen.getByLabelText(/Work time/)).toHaveValue(55);
    expect(screen.getByLabelText(/Break time/)).toHaveValue(12);
    expect(screen.getByLabelText(/Wrap-up/)).toHaveValue(30);
  });
});
