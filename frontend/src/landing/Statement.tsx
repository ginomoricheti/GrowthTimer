import { useCallback, useRef, useState } from 'react';
import { useScrollProgress } from './hooks/useScrollProgress';
import { STATEMENT } from './content';
import { revealProgress } from './scroll';
import layout from './layout.module.css';
import styles from './sections.module.css';

const WORDS = STATEMENT.split(' ');

/** A sentence that lights up word by word as it crosses the screen. */
const Statement = () => {
  const ref = useRef<HTMLParagraphElement>(null);
  const [lit, setLit] = useState(0);
  const onProgress = useCallback((progress: number) => setLit(Math.round(progress * WORDS.length)), []);
  useScrollProgress(ref, revealProgress, onProgress);

  return (
    <section className={layout.section} aria-label="Who it is for">
      <div className={layout.container}>
        <p ref={ref} className={styles.statement}>
          {WORDS.map((word, i) => (
            <span key={i} data-lit={i < lit}>
              {word}{' '}
            </span>
          ))}
        </p>
      </div>
    </section>
  );
};

export default Statement;
