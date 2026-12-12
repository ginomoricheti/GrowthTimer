import { useResolvedTheme } from '@/shared/theme/theme';
import Reveal from './Reveal';
import layout from './layout.module.css';
import styles from './sections.module.css';

const Showcase = () => {
  const theme = useResolvedTheme();

  return (
    <section className={`${layout.section} ${styles.showcase}`} aria-labelledby="showcase-title">
      <div className={layout.container}>
        <Reveal className={styles.intro}>
          <p className={layout.eyebrow}>The app</p>
          <h2 id="showcase-title" className={`${layout.heading} ${layout.center}`}>
            Quiet by design.
          </h2>
          <p className={`${layout.lead} ${layout.center}`}>
            One screen for the timer, the year behind it as a heatmap, and everything else a click away.
          </p>
        </Reveal>
        <Reveal className={styles.frameWrap} delay={120}>
          <img
            className={styles.frame}
            src={`${import.meta.env.BASE_URL}img/screenshot-${theme}.png`}
            width={1600}
            height={1200}
            alt="GrowthTimer's timer counting down a work session, with a yearly activity heatmap below it."
            loading="lazy"
          />
          <ul className={styles.chips}>
            <li className={styles.chip} data-spot="a">
              <i style={{ background: 'var(--phase-work)' }} />
              Work and break phases
            </li>
            <li className={styles.chip} data-spot="b">
              <i style={{ background: 'var(--accent)' }} />
              A year at a glance
            </li>
            <li className={styles.chip} data-spot="c">
              <i style={{ background: 'var(--gold)' }} />
              Light and dark
            </li>
          </ul>
        </Reveal>
      </div>
    </section>
  );
};

export default Showcase;
