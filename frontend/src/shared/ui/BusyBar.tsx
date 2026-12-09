import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { useBusyIndicator } from './useBusyIndicator';
import styles from './BusyBar.module.css';

type BusyBarProps = {
  /** What is going on ("Exporting sessions…"), or null when nothing is. */
  label: string | null;
};

/** A thin indeterminate bar with a short label; it only shows for work that takes a noticeable time. */
const BusyBar = ({ label }: BusyBarProps) => {
  const visible = useBusyIndicator(label !== null);
  // Keep the text while the bar fades out after the work ended.
  const lastLabel = useRef('');
  if (label !== null) lastLabel.current = label;

  if (!visible) return null;

  // In the body: a transformed ancestor (the page slider) would turn `fixed` into "relative to it".
  return createPortal(
    <div className={styles.wrapper} role="status">
      <div className={styles.bar} aria-hidden="true" />
      <p className={styles.label}>{lastLabel.current}</p>
    </div>,
    document.body
  );
};

export default BusyBar;
