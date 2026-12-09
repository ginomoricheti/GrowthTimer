import styles from './RollingDigits.module.css';

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

type RollingDigitProps = { digit: number };

/**
 * One digit as a vertical strip 0-9 that slides to its value. It is a CSS
 * transition on `transform`, so a change in the middle of a slide simply
 * retargets it from where it is (no jump, nothing to cancel).
 */
export const RollingDigit = ({ digit }: RollingDigitProps) => (
  <span className={styles.digit} aria-hidden="true" data-digit={digit}>
    <span className={styles.strip} style={{ transform: `translateY(${-digit}em)` }}>
      {DIGITS.map((d) => (
        <span key={d} className={styles.cell}>
          {d}
        </span>
      ))}
    </span>
  </span>
);

type RollingDigitsProps = {
  /** A non-negative integer, shown with at least `minLength` digits. */
  value: number;
  minLength?: number;
};

/** A number made of rolling digits; each position keeps its own strip across ticks. */
const RollingDigits = ({ value, minLength = 2 }: RollingDigitsProps) => {
  const text = String(Math.max(0, Math.floor(value))).padStart(minLength, '0');
  return (
    <span className={styles.group} aria-hidden="true">
      {text.split('').map((char, index) => (
        // The position from the right is the identity: the units digit stays the units digit.
        <RollingDigit key={text.length - index} digit={Number(char)} />
      ))}
    </span>
  );
};

export default RollingDigits;
