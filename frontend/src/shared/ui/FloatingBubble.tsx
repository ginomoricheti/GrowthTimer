import type { CSSProperties, ReactNode } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import styles from './FloatingBubble.module.css';

type FloatingBubbleProps = {
  icon: IconDefinition;
  /** Names the panel for assistive technology. */
  label: string;
  /** Size of the panel once open, as CSS lengths. */
  width: string;
  height: string;
  /** Which way it grows: down from a bubble at the top, up from one at the bottom. */
  opens?: 'down' | 'up';
  children: ReactNode;
};

/**
 * A round button floating over the page that opens downward into a panel (down by default), on hover or
 * when focus is inside it. The panel is always in the DOM, so a shortcut can focus
 * a field in it and that opens it. Several can sit in one flex row.
 */
const FloatingBubble = ({ icon, label, width, height, opens = 'down', children }: FloatingBubbleProps) => (
  <div className={`${styles.slot} ${opens === 'up' ? styles.up : ''}`}>
    <section
      className={styles.bubble}
      aria-label={label}
      data-floating-bubble
      style={{ '--bubble-width': width, '--bubble-height': height } as CSSProperties}
    >
      <FontAwesomeIcon icon={icon} className={styles.icon} aria-hidden="true" />
      <div className={styles.panel}>{children}</div>
    </section>
  </div>
);

export default FloatingBubble;
