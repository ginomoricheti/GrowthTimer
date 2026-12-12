import { faCheck, faDatabase } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import Reveal from './Reveal';
import { DATA_PATH, DATA_POINTS } from './content';
import layout from './layout.module.css';
import styles from './sections.module.css';

const YourData = () => (
  <section id="data" className={layout.section} aria-labelledby="data-title">
    <div className={`${layout.container} ${styles.split}`}>
      <Reveal>
        <p className={layout.eyebrow}>Your data</p>
        <h2 id="data-title" className={layout.heading}>
          It all stays on your computer.
        </h2>
        <p className={`${layout.lead} ${styles.gap}`}>
          What you track is yours. GrowthTimer keeps it in a single local file and never reaches for the network.
        </p>
        <ul className={styles.checks}>
          {DATA_POINTS.map((point) => (
            <li key={point}>
              <FontAwesomeIcon icon={faCheck} aria-hidden="true" />
              {point}
            </li>
          ))}
        </ul>
      </Reveal>
      <Reveal delay={120}>
        <figure className={styles.file}>
          <FontAwesomeIcon icon={faDatabase} size="2x" aria-hidden="true" />
          <figcaption>One file, on Windows:</figcaption>
          <code>{DATA_PATH}</code>
          <p>Other systems use their equivalent app-data folder.</p>
        </figure>
      </Reveal>
    </div>
  </section>
);

export default YourData;
