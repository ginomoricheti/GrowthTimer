import { setThemePreference, useThemePreference, type ThemePreference } from './theme';
import styles from './ThemeSelector.module.css';

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/** Picks the theme; it applies right away, so the choice can be judged before closing the dialog. */
const ThemeSelector = () => {
  const current = useThemePreference();

  return (
    <div role="radiogroup" aria-label="Theme" className={styles.group}>
      {OPTIONS.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={current === value}
          className={`${styles.option} ${current === value ? styles.active : ''}`}
          onClick={() => setThemePreference(value)}
        >
          {label}
        </button>
      ))}
    </div>
  );
};

export default ThemeSelector;
