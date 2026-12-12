import { MAX_ESTIMATE_MINUTES } from '@/shared/types';
import styles from './EstimateField.module.css';

type EstimateFieldProps = {
  /** Minutes as typed; empty means no estimate. */
  value: string;
  onChange: (value: string) => void;
};

/** How long the user expects this block to take: optional, and compared with the real time afterwards. */
const EstimateField = ({ value, onChange }: EstimateFieldProps) => (
  <label className={styles.estimate}>
    <span>I expect this to take</span>
    <input
      type="number"
      inputMode="numeric"
      min={1}
      max={MAX_ESTIMATE_MINUTES}
      step={1}
      value={value}
      placeholder="–"
      aria-label="Estimate in minutes (optional)"
      onChange={(event) => onChange(event.target.value)}
    />
    <span>min</span>
  </label>
);

export default EstimateField;
