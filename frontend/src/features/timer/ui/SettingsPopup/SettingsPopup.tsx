import React, { useState } from 'react';
import styles from './SettingsPopup.module.css';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCheck, faGear, faPlay } from '@fortawesome/free-solid-svg-icons';
import { Dialog } from '@headlessui/react';
import AnchoredPanel from '@/shared/ui/AnchoredPanel';
import DialogHeader from '@/shared/ui/DialogHeader';
import dialog from '@/shared/ui/dialog.module.css';
import { toast } from 'react-toastify';
import { SOUNDS, playAlarm } from '../../audio';
import { SETTINGS_LIMITS, isValidSettings, type TimerSettings } from '../../storage';
import ThemeSelector from '@/shared/theme/ThemeSelector';
import ShortcutField from '../ShortcutField/ShortcutField';

interface SettingsPopupProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (settings: TimerSettings) => void;
  current: TimerSettings;
}

/** The form is only mounted while open, so it always starts from the current values. */
const SettingsDialog: React.FC<Omit<SettingsPopupProps, 'isOpen'>> = ({
  onClose,
  onSave,
  current,
}) => {
  const [workTime, setWorkTime] = useState(current.workTime);
  const [breakTime, setBreakTime] = useState(current.breakTime);
  const [wrapUpTime, setWrapUpTime] = useState(current.wrapUpTime);
  const [sound, setSound] = useState(current.sound);
  const [volume, setVolume] = useState(current.volume);
  const [muted, setMuted] = useState(current.muted);
  const [preWarning, setPreWarning] = useState(current.preWarning);
  const [breakTips, setBreakTips] = useState(current.breakTips);
  const [globalShortcut, setGlobalShortcut] = useState(current.globalShortcut);
  const [elastic, setElastic] = useState(current.elastic);
  const [elasticRatio, setElasticRatio] = useState(current.elasticRatio);
  const [elasticBreakMax, setElasticBreakMax] = useState(current.elasticBreakMax);
  const [elasticReminder, setElasticReminder] = useState(current.elasticReminder);

  const handleSave = () => {
    const edited = {
      workTime,
      breakTime,
      wrapUpTime,
      sound,
      volume,
      muted,
      preWarning,
      breakTips,
      globalShortcut,
      elastic,
      elasticRatio,
      elasticBreakMax,
      elasticReminder,
    };
    if (!isValidSettings(edited)) {
      toast.warning(
        `Use whole numbers: work ${SETTINGS_LIMITS.workTime.min}-${SETTINGS_LIMITS.workTime.max} min, ` +
          `break ${SETTINGS_LIMITS.breakTime.min}-${SETTINGS_LIMITS.breakTime.max} min, ` +
          `wrap-up ${SETTINGS_LIMITS.wrapUpTime.min}-${SETTINGS_LIMITS.wrapUpTime.max} s, ` +
          `elastic: one break minute per ${SETTINGS_LIMITS.elasticRatio.min}-${SETTINGS_LIMITS.elasticRatio.max} worked, ` +
          `longest break ${SETTINGS_LIMITS.elasticBreakMax.min}-${SETTINGS_LIMITS.elasticBreakMax.max} min, ` +
          `reminder ${SETTINGS_LIMITS.elasticReminder.min}-${SETTINGS_LIMITS.elasticReminder.max} min.`
      );
      return;
    }
    onSave(edited);
    onClose();
  };

  const handleCancel = () => {
    setWorkTime(current.workTime);
    setBreakTime(current.breakTime);
    setWrapUpTime(current.wrapUpTime);
    setSound(current.sound);
    setVolume(current.volume);
    setMuted(current.muted);
    setPreWarning(current.preWarning);
    setBreakTips(current.breakTips);
    setGlobalShortcut(current.globalShortcut);
    setElastic(current.elastic);
    setElasticRatio(current.elasticRatio);
    setElasticBreakMax(current.elasticBreakMax);
    setElasticReminder(current.elasticReminder);
    onClose();
  };

  const presetTimes = [
    { work: 25, break: 5, name: "Classic Pomodoro" },
    { work: 50, break: 10, name: "Long session" },
    { work: 15, break: 5, name: "Short session" },
    { work: 45, break: 15, name: "Deep work" },
  ];

  return (
    <Dialog open onClose={handleCancel} className="relative z-50">
      <div className={dialog.overlay} />
      <div className={dialog.wrap}>
        <AnchoredPanel className={styles.popup}>
          <div className={styles.header}>
            <DialogHeader icon={faGear} title="Timer settings" onClose={handleCancel} />
          </div>

          <div className={styles.content}>
            <div className={styles.section}>
              <h3>Presets</h3>
              <div className={styles.presets}>
                {presetTimes.map((preset, index) => (
                  <button
                    key={index}
                    className={`${styles.presetButton} ${
                      workTime === preset.work && breakTime === preset.break 
                        ? styles.activePreset 
                        : ''
                    }`}
                    onClick={() => {
                      setWorkTime(preset.work);
                      setBreakTime(preset.break);
                    }}
                  >
                    <div className={styles.presetName}>{preset.name}</div>
                    <div className={styles.presetTime}>
                      {preset.work}min / {preset.break}min
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.section}>
              <h3>Manual Configuration</h3>
            
              <div className={styles.inputGroup}>
                <label htmlFor="workTime">Work time (minutes):</label>
                <input
                  type="number"
                  id="workTime"
                  min={SETTINGS_LIMITS.workTime.min}
                  max={SETTINGS_LIMITS.workTime.max}
                  value={workTime}
                  onChange={(e) => setWorkTime(Number(e.target.value))}
                  className={styles.input}
                />
              </div>

              <div className={styles.inputGroup}>
                <label htmlFor="breakTime">Break time (minutes):</label>
                <input
                  type="number"
                  id="breakTime"
                  min={SETTINGS_LIMITS.breakTime.min}
                  max={SETTINGS_LIMITS.breakTime.max}
                  value={breakTime}
                  onChange={(e) => setBreakTime(Number(e.target.value))}
                  className={styles.input}
                />
              </div>

              <div className={styles.inputGroup}>
                <label className={styles.checkbox}>
                  <input type="checkbox" checked={breakTips} onChange={(e) => setBreakTips(e.target.checked)} />
                  Show an idea for the break (stretch, water, rest your eyes)
                </label>
              </div>

              <div className={styles.inputGroup}>
                <label htmlFor="wrapUpTime">Wrap-up before the break (seconds, 0 = off):</label>
                <input
                  type="number"
                  id="wrapUpTime"
                  min={SETTINGS_LIMITS.wrapUpTime.min}
                  max={SETTINGS_LIMITS.wrapUpTime.max}
                  value={wrapUpTime}
                  onChange={(e) => setWrapUpTime(Number(e.target.value))}
                  className={styles.input}
                />
                <small>When work ends you get this much extra time, counted as work, before the break starts.</small>
              </div>
            </div>

            <div className={styles.section}>
              <h3>Shortcut</h3>
              <ShortcutField value={globalShortcut} onChange={setGlobalShortcut} />
            </div>

            <div className={styles.section}>
              <h3>Elastic timer</h3>

              <div className={styles.inputGroup}>
                <label className={styles.checkbox}>
                  <input type="checkbox" checked={elastic} onChange={(e) => setElastic(e.target.checked)} />
                  Keep counting when the work time is up
                </label>
                <small>
                  Instead of starting the break, the timer counts up in overtime (still work) until you take it. The
                  break is proportional to what you worked. The wrap-up is not used.
                </small>
              </div>

              <div className={styles.inputGroup}>
                <label htmlFor="elasticRatio">Minutes worked for each minute of break:</label>
                <input
                  type="number"
                  id="elasticRatio"
                  min={SETTINGS_LIMITS.elasticRatio.min}
                  max={SETTINGS_LIMITS.elasticRatio.max}
                  value={elasticRatio}
                  onChange={(e) => setElasticRatio(Number(e.target.value))}
                  disabled={!elastic}
                  className={styles.input}
                />
              </div>

              <div className={styles.inputGroup}>
                <label htmlFor="elasticBreakMax">Longest break (minutes):</label>
                <input
                  type="number"
                  id="elasticBreakMax"
                  min={SETTINGS_LIMITS.elasticBreakMax.min}
                  max={SETTINGS_LIMITS.elasticBreakMax.max}
                  value={elasticBreakMax}
                  onChange={(e) => setElasticBreakMax(Number(e.target.value))}
                  disabled={!elastic}
                  className={styles.input}
                />
                <small>It is never shorter than the break time above.</small>
              </div>

              <div className={styles.inputGroup}>
                <label htmlFor="elasticReminder">Remind me after this much overtime (minutes, 0 = off):</label>
                <input
                  type="number"
                  id="elasticReminder"
                  min={SETTINGS_LIMITS.elasticReminder.min}
                  max={SETTINGS_LIMITS.elasticReminder.max}
                  value={elasticReminder}
                  onChange={(e) => setElasticReminder(Number(e.target.value))}
                  disabled={!elastic}
                  className={styles.input}
                />
              </div>
            </div>

            <div className={styles.section}>
              <h3>Sound</h3>

              <div className={styles.inputGroup}>
                <label htmlFor="alarmSound">Alarm sound:</label>
                <div className={styles.row}>
                  <select
                    id="alarmSound"
                    value={sound}
                    onChange={(e) => setSound(e.target.value)}
                    className={styles.input}
                    disabled={muted}
                  >
                    {SOUNDS.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={styles.sideButton}
                    onClick={() => playAlarm({ sound, volume, muted })}
                    disabled={muted}
                    aria-label="Preview the alarm sound"
                  >
                    <FontAwesomeIcon icon={faPlay} />
                  </button>
                </div>
              </div>

              <div className={styles.inputGroup}>
                <label htmlFor="alarmVolume">Volume: {volume}%</label>
                <input
                  type="range"
                  id="alarmVolume"
                  min={SETTINGS_LIMITS.volume.min}
                  max={SETTINGS_LIMITS.volume.max}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  disabled={muted}
                  className={styles.range}
                />
              </div>

              <div className={styles.inputGroup}>
                <label className={styles.checkbox}>
                  <input type="checkbox" checked={muted} onChange={(e) => setMuted(e.target.checked)} />
                  Mute the alarm and the warning
                </label>
              </div>

              <div className={styles.inputGroup}>
                <label htmlFor="preWarning">Soft warning before the end of a phase:</label>
                <select
                  id="preWarning"
                  value={preWarning}
                  onChange={(e) => setPreWarning(Number(e.target.value))}
                  className={styles.input}
                  disabled={muted}
                >
                  <option value={0}>Off</option>
                  <option value={30}>30 seconds before</option>
                  <option value={60}>1 minute before</option>
                  <option value={120}>2 minutes before</option>
                </select>
              </div>
            </div>

            <div className={styles.section}>
              <h3>Appearance</h3>
              <ThemeSelector />
            </div>
          </div>

          <div className={styles.footer}>
            <button className={dialog.btn} onClick={handleCancel}>
              Cancel
            </button>
            <button
              className={`${dialog.btn} ${dialog.primary} ${styles.saveButton}`}
              onClick={handleSave}
              disabled={workTime <= 0 || breakTime <= 0}
            >
              <FontAwesomeIcon icon={faCheck} />
              Save
            </button>
          </div>
        </AnchoredPanel>
      </div>
    </Dialog>
  );
};

const SettingsPopup: React.FC<SettingsPopupProps> = ({ isOpen, ...dialogProps }) =>
  isOpen ? <SettingsDialog {...dialogProps} /> : null;

export default SettingsPopup;