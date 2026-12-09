import type { ReactNode } from 'react';
import styles from './Panel.module.css';

type PanelProps = {
  title: string;
  /** One line under the title: what the numbers cover. */
  subtitle?: string;
  /** Controls for this chart, at the right of the title. */
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
};

/** A soft, rounded card that holds one chart. */
const Panel = ({ title, subtitle, actions, className = '', children }: PanelProps) => (
  <section className={`${styles.panel} ${className}`} aria-label={title}>
    <header className={styles.header}>
      <div>
        <h3 className={styles.title}>{title}</h3>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      {actions}
    </header>
    <div className={styles.body}>{children}</div>
  </section>
);

export default Panel;
