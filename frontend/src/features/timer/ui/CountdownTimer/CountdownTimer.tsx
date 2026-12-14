import styles from './CountdownTimer.module.css';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCircleInfo, faGear, faPause, faPlay, faRotateRight } from '@fortawesome/free-solid-svg-icons';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { toast } from 'react-toastify';
import usePomodoroTimer from '../../hooks/usePomodoroTimer';
import useTimerShortcuts from '../../hooks/useTimerShortcuts';
import useMiniTimerBridge from '../../hooks/useMiniTimerBridge';
import useGlobalShortcut from '../../hooks/useGlobalShortcut';
import useDurationAdjust, { adjustedMinutes } from '../../hooks/useDurationAdjust';
import useCloseGuard, { closeWindow } from '../../hooks/useCloseGuard';
import {
  clearPendingSession,
  loadPendingSession,
  loadSettings,
  savePendingSession,
  saveSettings,
  SETTINGS_LIMITS,
  type TimerSettings,
} from '../../storage';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import { Skeleton } from '@/shared/ui/Skeleton';
import { getErrorMessage } from '@/shared/utils/errors';
import EndSessionPopup, { EndSessionData } from '../EndSessionPopup/EndSessionPopup';
import SettingsPopup from '../SettingsPopup/SettingsPopup';
import RollingDigits from '../RollingDigits/RollingDigits';
import SessionComplete from '../SessionComplete/SessionComplete';
import { buildCompletion, type SessionCompletion } from '@/shared/utils/sessionCompletion';
import HeatMap from '../../../history/ui/HeatMap/HeatMap';
import EstimateField from '../EstimateField/EstimateField';
import { estimateMinutes } from '@/shared/utils/estimates';
import CarryOverDialog from '../../../intentions/ui/CarryOverDialog/CarryOverDialog';
import BubbleButton from '@/shared/ui/BubbleButton';
import FloatingBubble from '@/shared/ui/FloatingBubble';
import AboutLinks from '../../../sidebar/ui/AboutLinks/AboutLinks';
import DayReview from '../../../review/ui/DayReview/DayReview';
import BreakTip from '../BreakTip/BreakTip';
import ThoughtCapture from '../../../thoughts/ui/ThoughtCapture/ThoughtCapture';
import ThoughtReview from '../../../thoughts/ui/ThoughtReview/ThoughtReview';
import { PomodoroRecordGet } from '@/shared/types';
import { usePomodoros } from "@/shared/context/AppDataContext";
import { toLocalDateStr, toLocalDateTimeStr } from '@/shared/utils/date';
import { minutesWorkedOn } from '@/shared/utils/pomodoros';

/** Sessions are stored in whole minutes, so shorter ones can't be saved. */
const MIN_SESSION_SECONDS = 60;

/** How long the new length stays next to the phase name after it is adjusted. */
const ADJUSTED_HINT_MS = 1500;

interface CountdownTimerProps {
  pomodoros: PomodoroRecordGet[],
  /** Bubbles that go first in the corner row, before the day and the notepad. */
  navigation?: ReactNode,
}

const CountdownTimer = ({ pomodoros, navigation }: CountdownTimerProps) => {
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [isSettingsPopupOpen, setIsSettingsPopupOpen] = useState(false);

  const [settings, setSettings] = useState(loadSettings);
  const { workTime, breakTime } = settings;
  // The tip of the last break, so the next one is a different one.
  const lastTip = useRef<string | null>(null);
  const rememberTip = useCallback((tip: string) => {
    lastTip.current = tip;
  }, []);

  // Work that a previous run left unsaved (crash, killed process): offered again
  // before anything else, since the new timer starts from zero.
  const [recovered, setRecovered] = useState(() => {
    const pending = loadPendingSession();
    return pending && pending.workedSeconds >= MIN_SESSION_SECONDS ? pending : null;
  });
  const [isCloseConfirmOpen, setIsCloseConfirmOpen] = useState(false);
  const [completion, setCompletion] = useState<SessionCompletion | null>(null);

  const { addPomodoro, loading } = usePomodoros();

  const date = new Date();
  const day = date.toLocaleDateString('en-US', { weekday: 'long' });
  const dayOfMonth = String(date.getDate()).padStart(2, '0');
  const nameMont = date.toLocaleString('en-US', { month: 'long' });

  const getTimeWithoutSeconds = () =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const [ctime, setTime] = useState(getTimeWithoutSeconds());

  useEffect(() => {
    const timer = setInterval(() => {
      setTime(getTimeWithoutSeconds());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const {
    timeLeft,
    isActive,
    isBreak,
    isWrapUp,
    isOvertime,
    status,
    start,
    stop,
    startBreak,
    keepGoing,
    reset: resetTimer,
    workedSeconds: sessionWorkedSeconds,
    phaseEndsAt,
    remainingMs,
  } = usePomodoroTimer(settings);

  // Thoughts parked during this block: they belong to the session saved at its end.
  // How long the user expects this block to take, as typed; optional.
  const [estimate, setEstimate] = useState(0); // pomodoros expected; 0 = no estimate
  const captureInput = useRef<HTMLInputElement>(null);
  const capturedThoughts = useRef<number[]>([]);
  const focusCapture = useCallback(() => captureInput.current?.focus(), []);

  useTimerShortcuts({ isActive, start, stop, reset: resetTimer, onCapture: focusCapture });
  // Start / pause from any app, as chosen in the settings.
  useGlobalShortcut(settings.globalShortcut);

  // The widget shown while the window is minimized: same actions as the buttons here.
  useMiniTimerBridge({
    status,
    isBreak,
    isWrapUp,
    isOvertime,
    phaseEndsAt,
    remainingMs,
    onCommand: (command) => (command === 'reset' ? resetTimer() : isActive ? stop() : start()),
  });

  // The length of the phase about to start can be changed in place (wheel over the
  // timer, + / - keys); a phase in progress keeps the length it started with.
  const phaseMinutes = isBreak ? breakTime : workTime;
  const atPhaseStart = status === 'idle' || (status === 'paused' && !isOvertime && timeLeft === phaseMinutes * 60);
  const [adjustedTo, setAdjustedTo] = useState<number | null>(null);
  const adjustedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(adjustedTimer.current), []);

  const adjustDuration = useCallback(
    (delta: number) => {
      const key = isBreak ? 'breakTime' : 'workTime';
      const next = adjustedMinutes(phaseMinutes, delta, SETTINGS_LIMITS[key]);
      if (next !== phaseMinutes) {
        const adjusted = { ...settings, [key]: next };
        setSettings(adjusted);
        saveSettings(adjusted);
      }
      // Shown even at a limit, so the user sees why nothing moved.
      setAdjustedTo(next);
      clearTimeout(adjustedTimer.current);
      adjustedTimer.current = setTimeout(() => setAdjustedTo(null), ADJUSTED_HINT_MS);
    },
    [isBreak, phaseMinutes, settings]
  );
  const { onWheel } = useDurationAdjust({ enabled: atPhaseStart, onAdjust: adjustDuration });

  // Keep the session in progress on disk, so a crash does not lose it.
  const hadWork = useRef(false);
  // When the block really started, for the session saved at its end.
  const blockStartedAt = useRef<Date | null>(null);
  useEffect(() => {
    if (sessionWorkedSeconds > 0) {
      savePendingSession(sessionWorkedSeconds);
      if (!hadWork.current) blockStartedAt.current = new Date(Date.now() - sessionWorkedSeconds * 1000);
      hadWork.current = true;
    } else if (hadWork.current) {
      clearPendingSession();
      hadWork.current = false;
      blockStartedAt.current = null;
    }
  }, [sessionWorkedSeconds]);

  // Closing the window must not silently throw away a session that can be saved.
  const hasUnsavedWork = sessionWorkedSeconds >= MIN_SESSION_SECONDS;
  useCloseGuard(hasUnsavedWork, () => setIsCloseConfirmOpen(true));

  // Colour is not the only signal of the phase: it is also written out (and
  // announced to screen readers when it changes).
  const phaseLabel =
    status === 'idle'
      ? 'Ready'
      : status === 'paused'
        ? 'Paused'
        : isBreak
          ? 'Break'
          : isOvertime
            ? 'Overtime'
            : isWrapUp
              ? 'Wrap up'
              : 'Work';
  const minutesLeft = Math.floor(timeLeft / 60);
  const secondsLeft = timeLeft % 60;

  // The page background follows the timer through CSS (see index.css).
  useEffect(() => {
    const root = document.documentElement;
    if (status === 'idle') {
      delete root.dataset.timer;
    } else {
      root.dataset.timer = status === 'paused' ? 'paused' : isBreak ? 'break' : 'work';
    }
  }, [status, isBreak]);

  // Today's total = what is already saved (so it survives restarts and always
  // matches the history) + the session in progress.
  const todayKey = toLocalDateStr(date);
  const savedTodaySeconds = useMemo(
    () => minutesWorkedOn(pomodoros, new Date()) * 60,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- todayKey makes it roll over at midnight
    [pomodoros, todayKey]
  );
  const totalWorkedSeconds = savedTodaySeconds + sessionWorkedSeconds;

  // Formatting hours and minutes
  const hours = Math.floor(totalWorkedSeconds / 3600);
  const minutes = Math.floor((totalWorkedSeconds % 3600) / 60);
  const formattedWorkedTime = `${hours}h ${minutes}m`;

  const handleSettingsSave = (newSettings: TimerSettings) => {
    setSettings(newSettings);
    saveSettings(newSettings);

    // Only a change of lengths restarts the timer; sound, volume and mute apply to the
    // next alarm and must not throw away the session in progress.
    const lengthsChanged =
      newSettings.workTime !== settings.workTime ||
      newSettings.breakTime !== settings.breakTime ||
      newSettings.wrapUpTime !== settings.wrapUpTime;
    if (!lengthsChanged) {
      toast.success('Settings saved');
      return;
    }

    const summary = `Settings update: ${newSettings.workTime}m work, ${newSettings.breakTime}m break`;
    if (isActive) {
      stop();
      resetTimer();
      toast.info(summary);
    } else {
      resetTimer();
      toast.success(summary);
    }
  };

  const handleOpenEndSession = () => {
    if (sessionWorkedSeconds < MIN_SESSION_SECONDS) {
      toast.warning('Work at least 1 minute before ending the session.');
      return;
    }
    stop();
    setIsPopupOpen(true);
  };

  const handleEndSession = async ({ project, goal, task, note }: EndSessionData) => {
    const workedMinutes = Math.floor((recovered?.workedSeconds ?? sessionWorkedSeconds) / 60);

    // A failure propagates to the popup, which shows it and stays open; the
    // session is only reset once it has really been saved.
    await addPomodoro({
      minutes: workedMinutes,
      idProject: project.id,
      idTask: Number(task),
      idGoal: goal?.id,
      note: note || undefined,
      thoughtIds: capturedThoughts.current,
      estimatedMinutes: estimateMinutes(estimate, workTime),
      // A session recovered after a crash does not know when it began.
      startedAt: !recovered && blockStartedAt.current ? toLocalDateTimeStr(blockStartedAt.current) : undefined,
    });
    capturedThoughts.current = [];
    setEstimate(0);
    setCompletion(
      buildCompletion({
        minutes: workedMinutes,
        projectName: project.name,
        goal: goal && {
          title: goal.title,
          completedMinutes: goal.completedMinutes,
          targetMinutes: goal.targetMinutes,
        },
      })
    );

    if (recovered) {
      clearPendingSession();
      setRecovered(null);
    }
    resetTimer();
  };

  const handleCloseWithoutSaving = async () => {
    clearPendingSession();
    try {
      await closeWindow();
    } catch (error) {
      // Still here: the session goes on, so keep protecting it.
      savePendingSession(sessionWorkedSeconds);
      setIsCloseConfirmOpen(false);
      toast.error(`Could not close the window: ${getErrorMessage(error)}`);
    }
  };

  const unsavedMinutes = Math.floor((recovered?.workedSeconds ?? sessionWorkedSeconds) / 60);

  return (
    <>
      <div className={styles.dock}>
        {navigation}
        <DayReview />
        <ThoughtCapture
          inputRef={captureInput}
          onCaptured={(thought) => capturedThoughts.current.push(thought.id)}
        />
      </div>

      <EstimateField pomodoros={estimate} pomodoroMinutes={workTime} onChange={setEstimate} />

      <div className={styles.timerBox}>
        <h3 className={styles.dateTitle}>
          {`${day} ${dayOfMonth} of ${nameMont}`} | <span key={ctime} className={styles.fadeIn}>{ctime}</span>
        </h3>

        <p className={styles.phaseLabel} role="status">
          <span key={phaseLabel} className={styles.fadeIn}>{phaseLabel}</span>
          {adjustedTo !== null && ` · ${adjustedTo} min`}
        </p>

        <div
          className={styles.timerDisplay}
          role="timer"
          onWheel={onWheel}
          aria-label={`${minutesLeft} minutes ${secondsLeft} seconds ${isOvertime ? 'of overtime' : 'left'}`}
        >
          {isOvertime && <span className={styles.overtimeSign} aria-hidden="true">+</span>}
          <RollingDigits value={minutesLeft} />
          <span className={styles.colon} aria-hidden="true">:</span>
          <RollingDigits value={secondsLeft} />
        </div>

        <div className={styles.timerButtons}>
          <button
            className={`${isActive ? styles.inactiveButton : styles.start}`}
            onClick={start}
            disabled={isActive}
            aria-label="Start timer"
            title="Start (Space)"
          >
            <FontAwesomeIcon icon={faPlay} />
          </button>
          <button
            className={`${!isActive ? styles.inactiveButton : styles.stop}`}
            onClick={stop}
            disabled={!isActive}
            aria-label="Pause timer"
            title="Pause (Space)"
          >
            <FontAwesomeIcon icon={faPause} />
          </button>
          <button
            className={styles.reset}
            onClick={resetTimer}
            aria-label="Reset timer"
            title="Reset (R, while not running)"
          >
            <FontAwesomeIcon icon={faRotateRight} />
          </button>
        </div>

        {isWrapUp && (
          <div className={styles.wrapUpActions}>
            <button onClick={startBreak}>Start break now</button>
            <button onClick={keepGoing}>Keep going</button>
          </div>
        )}

        {isOvertime && isActive && (
          <div className={styles.wrapUpActions}>
            <button onClick={startBreak}>Take break</button>
          </div>
        )}

        <button className={styles.offButton} onClick={handleOpenEndSession}>
          END SESSION
        </button>

        {completion && <SessionComplete completion={completion} onDismiss={() => setCompletion(null)} />}

        <EndSessionPopup
          isOpen={isPopupOpen}
          onClose={() => setIsPopupOpen(false)}
          onConfirm={handleEndSession}
          workedMinutes={unsavedMinutes}
          estimatedMinutes={estimateMinutes(estimate, workTime)}
        />

        <ConfirmDialog
          isOpen={isCloseConfirmOpen}
          title="Close Growth Timer?"
          message={`You have ${unsavedMinutes} minutes of work that has not been saved.`}
          onDismiss={() => setIsCloseConfirmOpen(false)}
          actions={[
            {
              label: 'Save session',
              tone: 'primary',
              onClick: () => {
                setIsCloseConfirmOpen(false);
                handleOpenEndSession();
              },
            },
            { label: 'Keep working', onClick: () => setIsCloseConfirmOpen(false) },
            { label: 'Close without saving', tone: 'danger', onClick: () => void handleCloseWithoutSaving() },
          ]}
        />

        <ConfirmDialog
          isOpen={recovered !== null && !isPopupOpen}
          title="Unsaved session found"
          message={`Growth Timer closed unexpectedly with ${unsavedMinutes} minutes of work that was never saved. Do you want to save it now?`}
          actions={[
            { label: 'Save it', tone: 'primary', onClick: () => setIsPopupOpen(true) },
            {
              label: 'Discard',
              tone: 'danger',
              onClick: () => {
                clearPendingSession();
                setRecovered(null);
              },
            },
          ]}
        />

        <SettingsPopup
          isOpen={isSettingsPopupOpen}
          onClose={() => setIsSettingsPopupOpen(false)}
          onSave={handleSettingsSave}
          current={settings}
        />
      </div>

      {/* Hangs under the timer without taking room: showing or hiding it must not move the clock. */}
      <div className={styles.belowTimer}>
        <div className={styles.belowTimerContent}>
          {isBreak && status !== 'idle' && settings.breakTips && <BreakTip previous={lastTip.current} onShow={rememberTip} />}

          {isBreak && <ThoughtReview />}
        </div>
      </div>

      {/* After an unsaved session from a crash has been dealt with: one question at a time. */}
      <CarryOverDialog hold={recovered !== null} />

      <div className={styles.dockBottom}>
        <BubbleButton icon={faGear} label="Timer settings" onClick={() => setIsSettingsPopupOpen(true)} />
        <FloatingBubble icon={faCircleInfo} label="About" width="270px" height="196px" opens="up">
          <h2 className={styles.dockTitle}>About</h2>
          <AboutLinks />
        </FloatingBubble>
      </div>

      <h4 className={styles.currentTimeDetails}>
        You've worked for{' '}
        {loading ? (
          // Until the saved sessions arrive the total would read a wrong "0h 0m".
          <Skeleton width={48} height={14} className={styles.skeletonInline} />
        ) : (
          <span key={formattedWorkedTime} className={styles.fadeIn}>{formattedWorkedTime}</span>
        )}
      </h4>

      <HeatMap data={pomodoros} loading={loading} />
    </>
  );
};

export default CountdownTimer;