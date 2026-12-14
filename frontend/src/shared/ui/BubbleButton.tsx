import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import styles from './FloatingBubble.module.css';

type BubbleButtonProps = {
  icon: IconDefinition;
  label: string;
  onClick: () => void;
};

/** A round button that looks like the floating bubbles but acts when pressed, for what needs a dialog. */
const BubbleButton = ({ icon, label, onClick }: BubbleButtonProps) => (
  <div className={styles.slot}>
    <button type="button" className={styles.round} aria-label={label} title={label} onClick={onClick}>
      <FontAwesomeIcon icon={icon} />
    </button>
  </div>
);

export default BubbleButton;
