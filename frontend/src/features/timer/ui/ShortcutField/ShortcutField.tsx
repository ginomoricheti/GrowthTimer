import { useState } from 'react';
import { acceleratorFromEvent } from '../../shortcut';
import styles from '../SettingsPopup/SettingsPopup.module.css';

type ShortcutFieldProps = {
  /** The shortcut as the backend reads it; empty means off. */
  value: string;
  onChange: (value: string) => void;
};

/** Records a key combination instead of asking for it to be typed. */
const ShortcutField = ({ value, onChange }: ShortcutFieldProps) => {
  const [hint, setHint] = useState('');

  return (
    <div className={styles.inputGroup}>
      <label htmlFor="globalShortcut">Start / pause from any app (shortcut):</label>
      <div className={styles.row}>
        <input
          id="globalShortcut"
          type="text"
          readOnly
          className={styles.input}
          value={value}
          placeholder="Off. Click here and press the keys"
          onFocus={() => setHint('Press Ctrl, Alt or Cmd together with a key. Backspace turns it off.')}
          onBlur={() => setHint('')}
          onKeyDown={(event) => {
            if (event.key === 'Tab') return; // leaving the field must keep working
            if (event.key === 'Escape') {
              event.currentTarget.blur();
              return;
            }
            event.preventDefault();
            if (event.key === 'Backspace' || event.key === 'Delete') {
              onChange('');
              return;
            }
            const accelerator = acceleratorFromEvent(event);
            if (accelerator) onChange(accelerator);
          }}
        />
        <button type="button" className={styles.previewButton} onClick={() => onChange('')} disabled={!value}>
          Clear
        </button>
      </div>
      {hint && <small>{hint}</small>}
    </div>
  );
};

export default ShortcutField;
