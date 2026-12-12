import Reveal from './Reveal';
import { STEPS } from './content';
import layout from './layout.module.css';
import styles from './sections.module.css';

const Steps = () => (
  <section id="how" className={layout.section} aria-labelledby="how-title">
    <div className={layout.container}>
      <Reveal className={styles.intro}>
        <p className={layout.eyebrow}>How it works</p>
        <h2 id="how-title" className={`${layout.heading} ${layout.center}`}>
          Three steps, and you can skip one.
        </h2>
      </Reveal>
      <ol className={styles.steps}>
        {STEPS.map((step, i) => (
          <li key={step.title}>
            <Reveal className={styles.step} delay={i * 90}>
              <span className={styles.number}>{String(i + 1).padStart(2, '0')}</span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </Reveal>
          </li>
        ))}
      </ol>
    </div>
  </section>
);

export default Steps;
