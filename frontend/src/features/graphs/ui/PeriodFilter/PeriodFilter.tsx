import { quarterHasStarted, quarterLabel, type PeriodChoice, type PeriodPreset, type Quarter } from '../../period';
import styles from './PeriodFilter.module.css';

type PeriodFilterProps = {
  choice: PeriodChoice;
  onChange: (choice: PeriodChoice) => void;
  compare: boolean;
  onCompareChange: (compare: boolean) => void;
  /** What the choice covers, e.g. "December 2026". */
  label: string;
  /** What it is compared with, when it is; null otherwise. */
  previousLabel: string | null;
  now: Date;
  /** Years that can be picked, newest first. */
  years: number[];
};

const PRESETS: { value: PeriodPreset; label: string }[] = [
  { value: 'all', label: 'All time' },
  { value: 'year', label: 'This year' },
  { value: 'quarter', label: 'This quarter' },
  { value: 'month', label: 'This month' },
  { value: 'pick', label: 'Pick a quarter…' },
];

const QUARTERS: Quarter[] = [1, 2, 3, 4];

/** Chooses the period the whole dashboard covers, and whether to compare it with the one before. */
const PeriodFilter = ({ choice, onChange, compare, onCompareChange, label, previousLabel, now, years }: PeriodFilterProps) => {
  const canCompare = choice.preset !== 'all';
  const setYear = (year: number) => {
    // Moving to a year where the chosen quarter has not started falls back to the last one that has.
    const quarter = QUARTERS.filter((q) => quarterHasStarted(year, q, now)).pop() ?? 1;
    onChange({ ...choice, year, quarter: quarterHasStarted(year, choice.quarter, now) ? choice.quarter : quarter });
  };

  return (
    <div className={styles.bar}>
      <div className={styles.controls}>
        <label className={styles.field}>
          <span className={styles.caption}>Period</span>
          <select
            className={styles.select}
            value={choice.preset}
            onChange={(event) => onChange({ ...choice, preset: event.target.value as PeriodPreset })}
          >
            {PRESETS.map((preset) => (
              <option key={preset.value} value={preset.value}>{preset.label}</option>
            ))}
          </select>
        </label>
        {choice.preset === 'pick' && (
          <>
            <label className={styles.field}>
              <span className={styles.caption}>Year</span>
              <select className={styles.select} value={choice.year} onChange={(event) => setYear(Number(event.target.value))}>
                {years.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              <span className={styles.caption}>Quarter</span>
              <select
                className={styles.select}
                value={choice.quarter}
                onChange={(event) => onChange({ ...choice, quarter: Number(event.target.value) as Quarter })}
              >
                {QUARTERS.map((quarter) => (
                  <option key={quarter} value={quarter} disabled={!quarterHasStarted(choice.year, quarter, now)}>
                    {quarterLabel(choice.year, quarter)}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <label className={`${styles.toggle} ${canCompare ? '' : styles.disabled}`}>
          <input
            type="checkbox"
            checked={canCompare && compare}
            disabled={!canCompare}
            onChange={(event) => onCompareChange(event.target.checked)}
          />
          Compare with the previous period
        </label>
      </div>
      <p className={styles.summary} aria-live="polite">
        {label}
        {previousLabel && <span className={styles.versus}> vs {previousLabel}</span>}
      </p>
    </div>
  );
};

export default PeriodFilter;
