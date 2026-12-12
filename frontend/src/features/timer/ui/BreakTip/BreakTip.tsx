import { useEffect, useState } from 'react';
import { nextTip } from '../../tips';
import styles from './BreakTip.module.css';

type BreakTipProps = {
  /** The tip of the last break, so this one is a different one. */
  previous: string | null;
  /** Called with the tip shown, to remember it for the next break. */
  onShow: (tip: string) => void;
};

/** One idea for the break. Mount it for the length of the break: it picks its tip once. */
const BreakTip = ({ previous, onShow }: BreakTipProps) => {
  const [tip] = useState(() => nextTip(previous));
  useEffect(() => onShow(tip), [tip, onShow]);

  return (
    <p className={styles.tip} role="note">
      {tip}
    </p>
  );
};

export default BreakTip;
