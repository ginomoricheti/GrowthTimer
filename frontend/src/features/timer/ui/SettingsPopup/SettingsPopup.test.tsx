import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SettingsPopup from './SettingsPopup';
import { DEFAULT_SETTINGS } from '../../storage';

const toastWarning = vi.hoisted(() => vi.fn());
vi.mock('react-toastify', () => ({ toast: { warning: toastWarning } }));
vi.mock('@/shared/theme/ThemeSelector', () => ({ default: () => null }));
const playAlarm = vi.hoisted(() => vi.fn());
vi.mock('../../audio', async (importOriginal) => ({ ...(await importOriginal<typeof import('../../audio')>()), playAlarm }));

const props = { onClose: vi.fn(), onSave: vi.fn() };

describe('SettingsPopup', () => {
  it('shows nothing while closed', () => {
    render(<SettingsPopup isOpen={false} current={DEFAULT_SETTINGS} {...props} />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('starts from the current lengths every time it opens, even if they changed meanwhile', () => {
    const { rerender } = render(<SettingsPopup isOpen current={DEFAULT_SETTINGS} {...props} />);
    expect(screen.getByLabelText(/Work time/)).toHaveValue(50);

    rerender(<SettingsPopup isOpen={false} current={DEFAULT_SETTINGS} {...props} />);
    // Changed from outside (the wheel over the timer) while the dialog was closed.
    rerender(<SettingsPopup isOpen={false} current={{ ...DEFAULT_SETTINGS, workTime: 55, breakTime: 12, wrapUpTime: 30 }} {...props} />);
    rerender(<SettingsPopup isOpen current={{ ...DEFAULT_SETTINGS, workTime: 55, breakTime: 12, wrapUpTime: 30 }} {...props} />);

    expect(screen.getByLabelText(/Work time/)).toHaveValue(55);
    expect(screen.getByLabelText(/Break time/)).toHaveValue(12);
    expect(screen.getByLabelText(/Wrap-up/)).toHaveValue(30);
  });

  describe('sound', () => {
    const open = () => render(<SettingsPopup isOpen current={DEFAULT_SETTINGS} {...props} />);

    it('saves the chosen sound, volume, mute and warning together with the lengths', async () => {
      props.onSave.mockClear();
      open();

      await userEvent.selectOptions(screen.getByLabelText('Alarm sound:'), 'sound_3');
      fireEvent.change(screen.getByLabelText(/Volume/), { target: { value: '60' } });
      await userEvent.selectOptions(screen.getByLabelText(/Soft warning/), '60');
      await userEvent.click(screen.getByRole('button', { name: /save/i }));

      expect(props.onSave).toHaveBeenCalledWith({ ...DEFAULT_SETTINGS, sound: 'sound_3', volume: 60, preWarning: 60 });
    });

    it('previews the selected sound at the selected volume, even before saving', async () => {
      playAlarm.mockClear();
      open();

      await userEvent.selectOptions(screen.getByLabelText('Alarm sound:'), 'sound_4');
      fireEvent.change(screen.getByLabelText(/Volume/), { target: { value: '40' } });
      await userEvent.click(screen.getByRole('button', { name: 'Preview the alarm sound' }));

      expect(playAlarm).toHaveBeenCalledWith({ sound: 'sound_4', volume: 40, muted: false });
    });

    it('muting disables the sound controls and the preview', async () => {
      open();

      await userEvent.click(screen.getByLabelText(/Mute/));

      expect(screen.getByRole('button', { name: 'Preview the alarm sound' })).toBeDisabled();
      expect(screen.getByLabelText('Alarm sound:')).toBeDisabled();
      expect(screen.getByLabelText(/Volume/)).toBeDisabled();
    });
  });

  describe('global shortcut', () => {
    it('is off by default and is saved once the keys are pressed', async () => {
      props.onSave.mockClear();
      render(<SettingsPopup isOpen current={DEFAULT_SETTINGS} {...props} />);
      expect(screen.getByLabelText(/Start \/ pause from any app/)).toHaveValue('');

      fireEvent.keyDown(screen.getByLabelText(/Start \/ pause from any app/), { code: 'KeyP', key: 'p', ctrlKey: true, altKey: true });
      await userEvent.click(screen.getByRole('button', { name: /save/i }));

      expect(props.onSave).toHaveBeenCalledWith({ ...DEFAULT_SETTINGS, globalShortcut: 'Ctrl+Alt+P' });
    });

    it('starts from the one stored and can be turned off', async () => {
      props.onSave.mockClear();
      render(<SettingsPopup isOpen current={{ ...DEFAULT_SETTINGS, globalShortcut: 'Ctrl+Alt+P' }} {...props} />);
      expect(screen.getByLabelText(/Start \/ pause from any app/)).toHaveValue('Ctrl+Alt+P');

      await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
      await userEvent.click(screen.getByRole('button', { name: /save/i }));

      expect(props.onSave).toHaveBeenCalledWith({ ...DEFAULT_SETTINGS, globalShortcut: '' });
    });
  });

  describe('break tips', () => {
    it('are on by default and can be turned off', async () => {
      props.onSave.mockClear();
      render(<SettingsPopup isOpen current={DEFAULT_SETTINGS} {...props} />);
      expect(screen.getByLabelText(/idea for the break/)).toBeChecked();

      await userEvent.click(screen.getByLabelText(/idea for the break/));
      await userEvent.click(screen.getByRole('button', { name: /save/i }));

      expect(props.onSave).toHaveBeenCalledWith({ ...DEFAULT_SETTINGS, breakTips: false });
    });
  });

  describe('elastic timer', () => {
    const open = (current = DEFAULT_SETTINGS) => render(<SettingsPopup isOpen current={current} {...props} />);

    it('is off by default, with its options disabled', () => {
      open();

      expect(screen.getByLabelText(/Keep counting/)).not.toBeChecked();
      expect(screen.getByLabelText(/for each minute of break/)).toBeDisabled();
      expect(screen.getByLabelText(/Longest break/)).toBeDisabled();
      expect(screen.getByLabelText(/Remind me/)).toBeDisabled();
    });

    it('saves it on, with the ratio, the longest break and the reminder', async () => {
      props.onSave.mockClear();
      open();

      await userEvent.click(screen.getByLabelText(/Keep counting/));
      fireEvent.change(screen.getByLabelText(/for each minute of break/), { target: { value: '4' } });
      fireEvent.change(screen.getByLabelText(/Longest break/), { target: { value: '20' } });
      fireEvent.change(screen.getByLabelText(/Remind me/), { target: { value: '0' } });
      await userEvent.click(screen.getByRole('button', { name: /save/i }));

      expect(props.onSave).toHaveBeenCalledWith({
        ...DEFAULT_SETTINGS,
        elastic: true,
        elasticRatio: 4,
        elasticBreakMax: 20,
        elasticReminder: 0,
      });
    });

    it('starts from what is stored', () => {
      open({ ...DEFAULT_SETTINGS, elastic: true, elasticRatio: 8 });

      expect(screen.getByLabelText(/Keep counting/)).toBeChecked();
      expect(screen.getByLabelText(/for each minute of break/)).toHaveValue(8);
    });

    it('refuses a ratio outside the limits and says so', async () => {
      props.onSave.mockClear();
      toastWarning.mockClear();
      open();

      fireEvent.change(screen.getByLabelText(/for each minute of break/), { target: { value: '1' } });
      await userEvent.click(screen.getByRole('button', { name: /save/i }));

      expect(props.onSave).not.toHaveBeenCalled();
      expect(toastWarning).toHaveBeenCalledWith(expect.stringContaining('elastic'));
    });
  });
});
