import React, { useState } from 'react';
import styles from './SettingsPopup.module.css';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTimes, faCheck } from '@fortawesome/free-solid-svg-icons';
import { toast } from 'react-toastify';
import { SETTINGS_LIMITS, isValidSettings, type TimerSettings } from '../../storage';
import ThemeSelector from '@/shared/theme/ThemeSelector';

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

  const handleSave = () => {
    if (!isValidSettings({ workTime, breakTime, wrapUpTime })) {
      toast.warning(
        `Use whole numbers: work ${SETTINGS_LIMITS.workTime.min}-${SETTINGS_LIMITS.workTime.max} min, ` +
          `break ${SETTINGS_LIMITS.breakTime.min}-${SETTINGS_LIMITS.breakTime.max} min, ` +
          `wrap-up ${SETTINGS_LIMITS.wrapUpTime.min}-${SETTINGS_LIMITS.wrapUpTime.max} s.`
      );
      return;
    }
    onSave({ workTime, breakTime, wrapUpTime });
    onClose();
  };

  const handleCancel = () => {
    setWorkTime(current.workTime);
    setBreakTime(current.breakTime);
    setWrapUpTime(current.wrapUpTime);
    onClose();
  };

  const presetTimes = [
    { work: 25, break: 5, name: "Classic Pomodoro" },
    { work: 50, break: 10, name: "Long session" },
    { work: 15, break: 5, name: "Short session" },
    { work: 45, break: 15, name: "Deep work" },
  ];

  return (
    <div className={styles.overlay}>
      <div className={styles.popup} role="dialog" aria-modal="true" aria-label="Timer settings">
        <div className={styles.header}>
          <h2>Timer settings</h2>
          <button className={styles.closeButton} onClick={handleCancel} aria-label="Close settings">
            <FontAwesomeIcon icon={faTimes} />
          </button>
        </div>

        <div className={styles.content}>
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
            <h3>Appearance</h3>
            <ThemeSelector />
          </div>

          <div className={styles.section}>
            <h3>Predefined Settings</h3>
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
        </div>

        <div className={styles.footer}>
          <button className={styles.cancelButton} onClick={handleCancel}>
            Cancel
          </button>
          <button 
            className={styles.saveButton} 
            onClick={handleSave}
            disabled={workTime <= 0 || breakTime <= 0}
          >
            <FontAwesomeIcon icon={faCheck} />
            Save
          </button>
        </div>
      </div>
    </div>
  );
};

const SettingsPopup: React.FC<SettingsPopupProps> = ({ isOpen, ...dialogProps }) =>
  isOpen ? <SettingsDialog {...dialogProps} /> : null;

export default SettingsPopup;