import ThemeSelector from '@/shared/theme/ThemeSelector';
import { FOOTER_LINKS } from './content';
import layout from './layout.module.css';
import styles from './Footer.module.css';

const Footer = () => (
  <footer className={styles.footer}>
    <div className={`${layout.container} ${styles.inner}`}>
      <div className={styles.about}>
        <p className={styles.name}>
          <img src={`${import.meta.env.BASE_URL}img/logo.png`} alt="" width={28} height={28} />
          GrowthTimer
        </p>
        <p>A Pomodoro timer for putting your days in order. Open source, under the MIT license.</p>
        <p className={styles.small}>
          Maintained by{' '}
          <a href="https://github.com/ginomoricheti" rel="noopener">
            ginomoricheti
          </a>{' '}
          and its contributors. Screenshots use sample data. Clock footage from{' '}
          <a href="https://mixkit.co/free-stock-video/slowly-approaching-a-clock-on-a-black-background-28897/" rel="noopener">
            Mixkit
          </a>
          .
        </p>
      </div>
      <nav aria-label="Project">
        <ul className={styles.links}>
          {FOOTER_LINKS.map((link) => (
            <li key={link.href}>
              <a href={link.href} rel="noopener">
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className={styles.theme}>
        <p className={styles.small}>Theme</p>
        <ThemeSelector />
      </div>
    </div>
  </footer>
);

export default Footer;
