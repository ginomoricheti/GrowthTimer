import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CountdownTimer from './CountdownTimer';
import { DEFAULT_SETTINGS } from '../../storage';
import usePomodoroTimer from '../../hooks/usePomodoroTimer';
import useCloseGuard, { closeWindow } from '../../hooks/useCloseGuard';
import useMiniTimerBridge from '../../hooks/useMiniTimerBridge';
import useGlobalShortcut from '../../hooks/useGlobalShortcut';

const timer = vi.hoisted(() => ({ workedSeconds: 0 }));
const addPomodoro = vi.hoisted(() => vi.fn());
const data = vi.hoisted(() => ({ loading: false }));

vi.mock('react-toastify', () => ({ toast: { error: vi.fn(), warning: vi.fn(), success: vi.fn(), info: vi.fn() } }));
vi.mock('@/shared/context/AppDataContext', () => ({
  usePomodoros: () => ({ addPomodoro, loading: data.loading }),
}));
vi.mock('../../../history/ui/HeatMap/HeatMap', () => ({ default: () => null }));
// The thought components have their own tests; here only how the timer uses them.
vi.mock('../../../thoughts/ui/ThoughtCapture/ThoughtCapture', () => ({
  default: ({ inputRef, onCaptured }: { inputRef: React.Ref<HTMLInputElement>; onCaptured: (thought: { id: number }) => void }) => (
    <>
      <input ref={inputRef} aria-label="Park a thought" />
      <button onClick={() => onCaptured({ id: 7 })}>park thought 7</button>
      <button onClick={() => onCaptured({ id: 8 })}>park thought 8</button>
    </>
  ),
}));
vi.mock('../../../intentions/ui/CarryOverDialog/CarryOverDialog', () => ({
  default: ({ hold }: { hold?: boolean }) => <p>{hold ? 'carry over waits' : 'carry over free'}</p>,
}));
vi.mock('../../../review/ui/DayReview/DayReview', () => ({
  default: ({ isOpen }: { isOpen: boolean }) => (isOpen ? <p>day review</p> : null),
}));
vi.mock('../../../thoughts/ui/ThoughtReview/ThoughtReview', () => ({ default: () => <p>thought review</p> }));
vi.mock('../../hooks/useCloseGuard', () => ({ default: vi.fn(), closeWindow: vi.fn() }));
vi.mock('../../hooks/useMiniTimerBridge', () => ({ default: vi.fn() }));
vi.mock('../../hooks/useGlobalShortcut', () => ({ default: vi.fn() }));
vi.mock('../../hooks/usePomodoroTimer', () => ({
  default: vi.fn(() => ({
    timeLeft: 3000,
    isBreak: false,
    isActive: false,
    status: 'idle',
    start: vi.fn(),
    stop: vi.fn(),
    reset: vi.fn(),
    workedSeconds: timer.workedSeconds,
  })),
}));

// The real popups are covered by their own tests; here only how the timer drives them.
type PopupProps = { isOpen: boolean; onConfirm: (data: unknown) => Promise<void> };
vi.mock('../EndSessionPopup/EndSessionPopup', () => ({
  default: ({ isOpen, onConfirm: confirm }: PopupProps) => {
    // The real popup catches a failed save and stays open; so does this one.
    const onConfirm = (data: unknown) => confirm(data).catch(() => {});
    return isOpen ? (
      <>
        <button onClick={() => void onConfirm({ project: { id: 1, name: 'Java' }, goal: null, task: 2 })}>confirm end session</button>
        <button
          onClick={() =>
            void onConfirm({
              project: { id: 1, name: 'Java' },
              goal: { title: 'Spring', completedMinutes: 540, targetMinutes: 600 },
              task: 2,
            })
          }
        >
          confirm with goal
        </button>
      </>
    ) : null;
  },
}));
vi.mock('../SettingsPopup/SettingsPopup', () => ({
  default: ({ onSave }: { onSave: (settings: typeof DEFAULT_SETTINGS) => void }) => (
    <button onClick={() => onSave({ ...DEFAULT_SETTINGS, workTime: 30, breakTime: 7, wrapUpTime: 20 })}>save settings</button>
  ),
}));

// Tests that need another timer state replace the mock; every test starts from this one.
const defaultTimer = vi.mocked(usePomodoroTimer).getMockImplementation()!;

const pending = (workedSeconds: number) =>
  localStorage.setItem('growthtimer.pendingSession', JSON.stringify({ workedSeconds, savedAt: 1 }));
const lastGuard = () => vi.mocked(useCloseGuard).mock.calls.at(-1)!;

describe('CountdownTimer persistence', () => {
  beforeEach(() => {
    localStorage.clear();
    timer.workedSeconds = 0;
    data.loading = false;
    addPomodoro.mockReset().mockResolvedValue(undefined);
    vi.mocked(usePomodoroTimer).mockClear();
    vi.mocked(usePomodoroTimer).mockImplementation(defaultTimer);
    vi.mocked(useCloseGuard).mockClear();
    vi.mocked(closeWindow).mockReset().mockResolvedValue(undefined);
  });

  describe('adjusting the length in place', () => {
    const phase = (status: string, timeLeft: number, isBreak = false) =>
      vi.mocked(usePomodoroTimer).mockReturnValue({
        timeLeft,
        isBreak,
        isActive: status === 'running',
        status,
        start: vi.fn(),
        stop: vi.fn(),
        reset: vi.fn(),
        workedSeconds: 0,
      } as unknown as ReturnType<typeof usePomodoroTimer>);
    const stored = () => JSON.parse(localStorage.getItem('growthtimer.settings')!);

    it('changes and remembers the work length with the wheel and the keys', () => {
      phase('idle', 3000);
      render(<CountdownTimer pomodoros={[]} />);

      fireEvent.wheel(screen.getByRole('timer'), { deltaY: -100 });
      expect(stored()).toEqual({ ...DEFAULT_SETTINGS, workTime: 51 });
      expect(usePomodoroTimer).toHaveBeenLastCalledWith({ ...DEFAULT_SETTINGS, workTime: 51 });
      expect(screen.getByRole('status')).toHaveTextContent('Ready · 51 min');

      fireEvent.keyDown(window, { key: '-' });
      expect(stored()).toEqual(DEFAULT_SETTINGS);
    });

    it('stays inside the settings limits', () => {
      localStorage.setItem('growthtimer.settings', JSON.stringify({ workTime: 120, breakTime: 10 }));
      phase('idle', 7200);
      render(<CountdownTimer pomodoros={[]} />);

      fireEvent.wheel(screen.getByRole('timer'), { deltaY: -100, shiftKey: true });

      expect(stored().workTime).toBe(120);
    });

    it('adjusts the break length when a break is about to start', () => {
      phase('paused', 600, true);
      render(<CountdownTimer pomodoros={[]} />);

      fireEvent.wheel(screen.getByRole('timer'), { deltaY: -100 });

      expect(stored()).toEqual({ ...DEFAULT_SETTINGS, breakTime: 11 });
    });

    it.each([
      ['running', 'running', 2900],
      ['paused in the middle of a phase', 'paused', 1234],
    ])('is ignored while %s', (_name, status, timeLeft) => {
      phase(status, timeLeft);
      render(<CountdownTimer pomodoros={[]} />);

      fireEvent.wheel(screen.getByRole('timer'), { deltaY: -100 });
      fireEvent.keyDown(window, { key: '+' });

      expect(localStorage.getItem('growthtimer.settings')).toBeNull();
    });
  });

  describe('settings', () => {
    it('starts from the saved settings', () => {
      localStorage.setItem('growthtimer.settings', JSON.stringify({ workTime: 25, breakTime: 5, wrapUpTime: 30 }));

      render(<CountdownTimer pomodoros={[]} />);

      expect(usePomodoroTimer).toHaveBeenCalledWith({ ...DEFAULT_SETTINGS, workTime: 25, breakTime: 5, wrapUpTime: 30 });
    });

    it('does not restart a running timer when only the sound changes', async () => {
      const reset = vi.fn();
      const stop = vi.fn();
      vi.mocked(usePomodoroTimer).mockReturnValue({
        timeLeft: 1200,
        isBreak: false,
        isActive: true,
        status: 'running',
        start: vi.fn(),
        stop,
        reset,
        workedSeconds: 0,
      } as unknown as ReturnType<typeof usePomodoroTimer>);
      // The mocked dialog saves 30/7/20: start from exactly that, so only the sound differs.
      localStorage.setItem(
        'growthtimer.settings',
        JSON.stringify({ ...DEFAULT_SETTINGS, workTime: 30, breakTime: 7, wrapUpTime: 20, sound: 'sound_1' })
      );
      render(<CountdownTimer pomodoros={[]} />);

      await userEvent.click(screen.getByRole('button', { name: 'save settings' }));

      expect(stop).not.toHaveBeenCalled();
      expect(reset).not.toHaveBeenCalled();
      expect(JSON.parse(localStorage.getItem('growthtimer.settings')!).sound).toBe(DEFAULT_SETTINGS.sound);
    });

    it('remembers new settings for the next launch', async () => {
      render(<CountdownTimer pomodoros={[]} />);

      await userEvent.click(screen.getByRole('button', { name: 'save settings' }));

      expect(JSON.parse(localStorage.getItem('growthtimer.settings')!)).toEqual({ ...DEFAULT_SETTINGS, workTime: 30, breakTime: 7, wrapUpTime: 20 });
    });
  });

  describe('session in progress', () => {
    it('is kept on disk while there is work, and removed once the timer is reset', () => {
      timer.workedSeconds = 90;
      const { rerender } = render(<CountdownTimer pomodoros={[]} />);
      expect(JSON.parse(localStorage.getItem('growthtimer.pendingSession')!)).toMatchObject({ workedSeconds: 90 });

      timer.workedSeconds = 0;
      rerender(<CountdownTimer pomodoros={[]} />);

      expect(localStorage.getItem('growthtimer.pendingSession')).toBeNull();
    });

    it('guards the window close only when a saveable session exists', () => {
      timer.workedSeconds = 59;
      const { rerender } = render(<CountdownTimer pomodoros={[]} />);
      expect(lastGuard()[0]).toBe(false);

      timer.workedSeconds = 60;
      rerender(<CountdownTimer pomodoros={[]} />);
      expect(lastGuard()[0]).toBe(true);
    });

    it('asks before closing, and keeps working if told so', async () => {
      timer.workedSeconds = 600;
      render(<CountdownTimer pomodoros={[]} />);

      lastGuard()[1]();
      expect(await screen.findByRole('dialog', { name: 'Close Growth Timer?' })).toHaveTextContent('10 minutes');
      await userEvent.click(screen.getByRole('button', { name: 'Keep working' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(closeWindow).not.toHaveBeenCalled();
    });

    it('closes for real, forgetting the session, when told to close without saving', async () => {
      timer.workedSeconds = 600;
      render(<CountdownTimer pomodoros={[]} />);
      lastGuard()[1]();

      await userEvent.click(await screen.findByRole('button', { name: 'Close without saving' }));

      await waitFor(() => expect(closeWindow).toHaveBeenCalledTimes(1));
      expect(localStorage.getItem('growthtimer.pendingSession')).toBeNull();
    });

    it('keeps protecting the session if the window could not be closed', async () => {
      timer.workedSeconds = 600;
      vi.mocked(closeWindow).mockRejectedValueOnce(new Error('denied'));
      render(<CountdownTimer pomodoros={[]} />);
      lastGuard()[1]();

      await userEvent.click(await screen.findByRole('button', { name: 'Close without saving' }));

      await waitFor(() =>
        expect(JSON.parse(localStorage.getItem('growthtimer.pendingSession')!)).toMatchObject({ workedSeconds: 600 })
      );
    });
  });

  describe('unsaved session from a previous run', () => {
    it('is offered before anything else', async () => {
      pending(1800);

      render(<CountdownTimer pomodoros={[]} />);

      expect(await screen.findByRole('dialog', { name: 'Unsaved session found' })).toHaveTextContent('30 minutes');
    });

    it('is ignored when it is too short to be saved', () => {
      pending(30);

      render(<CountdownTimer pomodoros={[]} />);

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('can be discarded', async () => {
      pending(1800);
      render(<CountdownTimer pomodoros={[]} />);

      await userEvent.click(await screen.findByRole('button', { name: 'Discard' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(localStorage.getItem('growthtimer.pendingSession')).toBeNull();
      expect(addPomodoro).not.toHaveBeenCalled();
    });

    it('is saved with its own minutes, not with the new empty timer', async () => {
      pending(1800);
      render(<CountdownTimer pomodoros={[]} />);

      await userEvent.click(await screen.findByRole('button', { name: 'Save it' }));
      await userEvent.click(await screen.findByRole('button', { name: 'confirm end session' }));

      await waitFor(() =>
        expect(addPomodoro).toHaveBeenCalledWith({
          minutes: 30,
          idProject: 1,
          idTask: 2,
          idGoal: undefined,
          thoughtIds: [],
          estimatedMinutes: undefined,
          startedAt: undefined,
        })
      );
      await waitFor(() => expect(localStorage.getItem('growthtimer.pendingSession')).toBeNull());
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  describe('asking about earlier intentions', () => {
    it('is free to ask when there is no session to recover', () => {
      render(<CountdownTimer pomodoros={[]} />);

      expect(screen.getByText('carry over free')).toBeInTheDocument();
    });

    it('waits while an unsaved session from a crash is being dealt with', () => {
      pending(1800);
      render(<CountdownTimer pomodoros={[]} />);

      expect(screen.getByText('carry over waits')).toBeInTheDocument();
    });
  });

  describe('day review', () => {
    it('opens from its button', async () => {
      render(<CountdownTimer pomodoros={[]} />);
      expect(screen.queryByText('day review')).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Review your day' }));

      expect(screen.getByText('day review')).toBeInTheDocument();
    });
  });

  describe('global shortcut', () => {
    it('is none until one is chosen', () => {
      render(<CountdownTimer pomodoros={[]} />);

      expect(useGlobalShortcut).toHaveBeenLastCalledWith('');
    });

    it('is the one in the settings', () => {
      localStorage.setItem('growthtimer.settings', JSON.stringify({ globalShortcut: 'Ctrl+Alt+P' }));

      render(<CountdownTimer pomodoros={[]} />);

      expect(useGlobalShortcut).toHaveBeenLastCalledWith('Ctrl+Alt+P');
    });
  });

  describe('break tips', () => {
    const phase = (status: string, isBreak: boolean) =>
      vi.mocked(usePomodoroTimer).mockReturnValue({
        timeLeft: 300,
        isBreak,
        isActive: status === 'running',
        status,
        start: vi.fn(),
        stop: vi.fn(),
        reset: vi.fn(),
        workedSeconds: 0,
      } as unknown as ReturnType<typeof usePomodoroTimer>);

    it.each([
      ['during a break', 'running', true, true],
      ['while a break is paused', 'paused', true, true],
      ['while working', 'running', false, false],
      ['when the timer is idle', 'idle', false, false],
    ])('shows a tip only during a break: %s', (_name, status, isBreak, shown) => {
      phase(status, isBreak);
      render(<CountdownTimer pomodoros={[]} />);

      expect(screen.queryByRole('note') !== null).toBe(shown);
    });

    it('can be turned off in the settings', () => {
      localStorage.setItem('growthtimer.settings', JSON.stringify({ breakTips: false }));
      phase('running', true);
      render(<CountdownTimer pomodoros={[]} />);

      expect(screen.queryByRole('note')).not.toBeInTheDocument();
    });

    it('is a different one on the next break', () => {
      const tips: string[] = [];
      phase('running', true);
      const { rerender } = render(<CountdownTimer pomodoros={[]} />);
      for (let i = 0; i < 25; i++) {
        tips.push(screen.getByRole('note').textContent!);
        phase('running', false);
        rerender(<CountdownTimer pomodoros={[]} />);
        phase('running', true);
        rerender(<CountdownTimer pomodoros={[]} />);
      }

      expect(tips.slice(1).every((tip, index) => tip !== tips[index])).toBe(true);
    });
  });

  describe('when the block started', () => {
    afterEach(() => vi.useRealTimers());

    it('sends the moment the work began, not the moment it was saved', async () => {
      vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 3, 6, 10, 0, 0) });
      timer.workedSeconds = 1; // the first second of work: the block starts now
      const { rerender } = render(<CountdownTimer pomodoros={[]} />);
      vi.setSystemTime(new Date(2026, 3, 6, 10, 30, 0));
      timer.workedSeconds = 1800;
      rerender(<CountdownTimer pomodoros={[]} />);

      await userEvent.click(screen.getByRole('button', { name: 'END SESSION' }));
      await userEvent.click(await screen.findByRole('button', { name: 'confirm end session' }));

      await waitFor(() => expect(addPomodoro).toHaveBeenCalledWith(expect.objectContaining({ startedAt: '2026-04-06 09:59:59' })));
    });

    it('does not claim to know it for a session recovered after a crash', async () => {
      pending(1800);
      render(<CountdownTimer pomodoros={[]} />);
      await userEvent.click(screen.getByRole('button', { name: 'Save it' }));

      await userEvent.click(await screen.findByRole('button', { name: 'confirm end session' }));

      await waitFor(() => expect(addPomodoro).toHaveBeenCalledWith(expect.objectContaining({ startedAt: undefined })));
    });
  });

  describe('estimating a block', () => {
    it('counts the estimate in pomodoros of the current length, sends it with the session and forgets it for the next one', async () => {
      pending(1800);
      render(<CountdownTimer pomodoros={[]} />);
      await userEvent.click(screen.getByRole('button', { name: 'More pomodoros' }));
      await userEvent.click(screen.getByRole('button', { name: 'More pomodoros' }));
      await userEvent.click(screen.getByRole('button', { name: 'Save it' }));

      await userEvent.click(await screen.findByRole('button', { name: 'confirm end session' }));

      await waitFor(() => expect(addPomodoro).toHaveBeenCalledWith(expect.objectContaining({ estimatedMinutes: 2 * DEFAULT_SETTINGS.workTime })));
      expect(screen.getByTestId('pomodoro-count')).toHaveTextContent('–');
    });

    it('is optional', async () => {
      pending(1800);
      render(<CountdownTimer pomodoros={[]} />);
      await userEvent.click(screen.getByRole('button', { name: 'Save it' }));

      await userEvent.click(await screen.findByRole('button', { name: 'confirm end session' }));

      await waitFor(() => expect(addPomodoro).toHaveBeenCalledWith(expect.objectContaining({ estimatedMinutes: undefined })));
    });
  });

  describe('parking thoughts', () => {
    it('links the thoughts parked during the block to the session that is saved', async () => {
      pending(1800);
      render(<CountdownTimer pomodoros={[]} />);
      await userEvent.click(screen.getByRole('button', { name: 'park thought 7' }));
      await userEvent.click(screen.getByRole('button', { name: 'park thought 8' }));
      await userEvent.click(screen.getByRole('button', { name: 'Save it' }));

      await userEvent.click(await screen.findByRole('button', { name: 'confirm end session' }));

      await waitFor(() => expect(addPomodoro).toHaveBeenCalledWith(expect.objectContaining({ thoughtIds: [7, 8] })));
    });

    it('does not carry them over to the next session', async () => {
      pending(1800);
      render(<CountdownTimer pomodoros={[]} />);
      await userEvent.click(screen.getByRole('button', { name: 'park thought 7' }));
      await userEvent.click(screen.getByRole('button', { name: 'Save it' }));
      await userEvent.click(await screen.findByRole('button', { name: 'confirm end session' }));
      await waitFor(() => expect(addPomodoro).toHaveBeenCalledTimes(1));

      pending(1800);
      cleanup();
      render(<CountdownTimer pomodoros={[]} />);
      await userEvent.click(screen.getByRole('button', { name: 'Save it' }));
      await userEvent.click(await screen.findByRole('button', { name: 'confirm end session' }));

      await waitFor(() => expect(addPomodoro).toHaveBeenCalledTimes(2));
      expect(addPomodoro).toHaveBeenLastCalledWith(expect.objectContaining({ thoughtIds: [] }));
    });

    it('focuses the capture field with N, without starting or resetting anything', () => {
      const controls = { start: vi.fn(), stop: vi.fn(), reset: vi.fn() };
      vi.mocked(usePomodoroTimer).mockReturnValue({
        timeLeft: 3000,
        isBreak: false,
        isActive: false,
        status: 'idle',
        ...controls,
        workedSeconds: 0,
      } as unknown as ReturnType<typeof usePomodoroTimer>);
      render(<CountdownTimer pomodoros={[]} />);

      fireEvent.keyDown(window, { code: 'KeyN' });

      expect(screen.getByLabelText('Park a thought')).toHaveFocus();
      expect(controls.start).not.toHaveBeenCalled();
      expect(controls.reset).not.toHaveBeenCalled();
    });

    it.each([
      ['during the break', true, true],
      ['while working', false, false],
    ])('shows the thoughts to review %s: %s', (_name, isBreak, shown) => {
      vi.mocked(usePomodoroTimer).mockReturnValue({
        timeLeft: 300,
        isBreak,
        isActive: true,
        status: 'running',
        start: vi.fn(),
        stop: vi.fn(),
        reset: vi.fn(),
        workedSeconds: 0,
      } as unknown as ReturnType<typeof usePomodoroTimer>);
      render(<CountdownTimer pomodoros={[]} />);

      expect(screen.queryByText('thought review') !== null).toBe(shown);
    });
  });

  describe('session completion', () => {
    it('tells the user what was saved once the session is stored', async () => {
      pending(1800);
      render(<CountdownTimer pomodoros={[]} />);

      await userEvent.click(await screen.findByRole('button', { name: 'Save it' }));
      await userEvent.click(await screen.findByRole('button', { name: 'confirm end session' }));

      expect(await screen.findByText('Session saved')).toBeInTheDocument();
      expect(screen.getByText('30m on Java')).toBeInTheDocument();
    });

    it('celebrates when the session completes the goal', async () => {
      pending(3600);
      render(<CountdownTimer pomodoros={[]} />);

      await userEvent.click(await screen.findByRole('button', { name: 'Save it' }));
      await userEvent.click(await screen.findByRole('button', { name: 'confirm with goal' }));

      expect(await screen.findByText('Goal completed!')).toBeInTheDocument();
    });

    it('says nothing when saving failed', async () => {
      addPomodoro.mockRejectedValue(new Error('disk full'));
      pending(1800);
      render(<CountdownTimer pomodoros={[]} />);

      await userEvent.click(await screen.findByRole('button', { name: 'Save it' }));
      await userEvent.click(await screen.findByRole('button', { name: 'confirm end session' }));

      await waitFor(() => expect(addPomodoro).toHaveBeenCalled());
      expect(screen.queryByText('Session saved')).not.toBeInTheDocument();
    });
  });

  describe('while the saved sessions load', () => {
    it('does not show a wrong "0h 0m" for the day', () => {
      data.loading = true;
      render(<CountdownTimer pomodoros={[]} />);

      expect(screen.queryByText('0h 0m')).not.toBeInTheDocument();
    });

    it('shows the day total once they have loaded', () => {
      render(<CountdownTimer pomodoros={[]} />);

      expect(screen.getByText('0h 0m')).toBeInTheDocument();
    });
  });

  describe('commands from the minimized widget', () => {
    const controls = { start: vi.fn(), stop: vi.fn(), reset: vi.fn() };
    const timerWith = (status: string) =>
      vi.mocked(usePomodoroTimer).mockReturnValue({
        timeLeft: 600,
        isBreak: false,
        isActive: status === 'running',
        status,
        ...controls,
        workedSeconds: 0,
      } as unknown as ReturnType<typeof usePomodoroTimer>);
    const command = (name: 'toggle' | 'reset') =>
      vi.mocked(useMiniTimerBridge).mock.lastCall![0].onCommand(name);

    beforeEach(() => Object.values(controls).forEach((control) => control.mockClear()));

    it('starts an idle timer and pauses a running one with the same button', () => {
      timerWith('idle');
      render(<CountdownTimer pomodoros={[]} />);
      command('toggle');
      expect(controls.start).toHaveBeenCalledTimes(1);
      expect(controls.stop).not.toHaveBeenCalled();
    });

    it('pauses a running timer', () => {
      timerWith('running');
      render(<CountdownTimer pomodoros={[]} />);
      command('toggle');
      expect(controls.stop).toHaveBeenCalledTimes(1);
      expect(controls.start).not.toHaveBeenCalled();
    });

    it('resets like the Reset button', () => {
      timerWith('paused');
      render(<CountdownTimer pomodoros={[]} />);
      command('reset');
      expect(controls.reset).toHaveBeenCalledTimes(1);
    });
  });
});
