import type { CSSProperties } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import Reveal from './Reveal';
import { FEATURES } from './content';
import layout from './layout.module.css';
import styles from './sections.module.css';

const Features = () => (
  <section id="features" className={layout.section} aria-labelledby="features-title">
    <div className={layout.container}>
      <Reveal className={styles.intro}>
        <p className={layout.eyebrow}>What it does</p>
        <h2 id="features-title" className={`${layout.heading} ${layout.center}`}>
          Everything you need to keep your focus honest.
        </h2>
        <p className={`${layout.lead} ${layout.center}`}>
          A timer, a place to file what you did, and a few gentle ways to look back at it.
        </p>
      </Reveal>
      <ul className={styles.grid}>
        {FEATURES.map((feature, i) => (
          <li key={feature.title} className={styles.cell} style={{ '--span': feature.span } as CSSProperties}>
            <Reveal className={styles.card} delay={(i % 3) * 70}>
              <span className={styles.icon}>
                <FontAwesomeIcon icon={feature.icon} />
              </span>
              <h3>{feature.title}</h3>
              <p>{feature.body}</p>
            </Reveal>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

export default Features;
