import styles from './KpiCard.module.css';

type KpiCardProps = {
  label: string;
  value: string;
  /** Context for the value, e.g. the period it covers. */
  hint?: string;
  /**
   * Change against the previous period, in whole percent; null when there was
   * nothing to compare with. Leave it out when not comparing.
   */
  change?: { percent: number | null; versus: string };
};

const tone = (percent: number | null) =>
  percent === null || percent === 0 ? styles.flat : percent > 0 ? styles.up : styles.down;

const text = (percent: number | null) =>
  percent === null ? 'No data before' : percent === 0 ? 'No change' : `${percent > 0 ? '▲' : '▼'} ${Math.abs(percent)}%`;

/** One headline number. */
const KpiCard = ({ label, value, hint, change }: KpiCardProps) => (
  <div className={styles.kpi}>
    <span className={styles.label}>{label}</span>
    <strong className={styles.value}>{value}</strong>
    {hint && <span className={styles.hint}>{hint}</span>}
    {change && (
      <span className={`${styles.change} ${tone(change.percent)}`}>
        {text(change.percent)}
        <span className={styles.versus}> vs {change.versus}</span>
      </span>
    )}
  </div>
);

export default KpiCard;
