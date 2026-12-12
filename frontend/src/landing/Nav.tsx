import { NAV_LINKS, REPO_URL } from './content';
import styles from './Nav.module.css';

const Nav = () => (
  <header className={styles.nav}>
    <div className={styles.bar}>
      <a href="#top" className={styles.brand}>
        <img src={`${import.meta.env.BASE_URL}img/logo.png`} alt="" width={28} height={28} />
        GrowthTimer
      </a>
      <nav aria-label="Main" className={styles.links}>
        <ul>
          {NAV_LINKS.map((link) => (
            <li key={link.href}>
              <a href={link.href}>{link.label}</a>
            </li>
          ))}
          <li>
            <a href={REPO_URL} rel="noopener">
              GitHub
            </a>
          </li>
        </ul>
      </nav>
      <a href="#install" className={styles.cta}>
        Download
      </a>
    </div>
  </header>
);

export default Nav;
