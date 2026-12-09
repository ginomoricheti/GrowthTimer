import styles from './KpiCard.module.css';

type KpiCardProps = {
  label: string;
  value: string;
  /** Context for the value, e.g. the period it covers. */
  hint?: string;
};

/** One headline number. */
const KpiCard = ({ label, value, hint }: KpiCardProps) => (
  <div className={styles.kpi}>
    <span className={styles.label}>{label}</span>
    <strong className={styles.value}>{value}</strong>
    {hint && <span className={styles.hint}>{hint}</span>}
  </div>
);

export default KpiCard;
