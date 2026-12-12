import Reveal from './Reveal';
import { FAQ } from './content';
import layout from './layout.module.css';
import styles from './sections.module.css';

const Faq = () => (
  <section id="faq" className={layout.section} aria-labelledby="faq-title">
    <div className={`${layout.container} ${styles.faqWrap}`}>
      <Reveal className={styles.intro}>
        <p className={layout.eyebrow}>FAQ</p>
        <h2 id="faq-title" className={`${layout.heading} ${layout.center}`}>
          Questions, answered plainly.
        </h2>
      </Reveal>
      <Reveal>
        <div className={styles.faq}>
          {FAQ.map((item) => (
            <details key={item.q}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </Reveal>
    </div>
  </section>
);

export default Faq;
