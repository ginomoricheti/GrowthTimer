import { useState } from 'react';
import Reveal from './Reveal';
import { INSTALL, REPO_URL, RELEASES_URL } from './content';
import { detectOs } from './platform';
import layout from './layout.module.css';
import styles from './sections.module.css';

const Install = () => {
  const [mine] = useState(() => detectOs(navigator.userAgent));

  return (
    <section id="install" className={layout.section} aria-labelledby="install-title">
      <div className={layout.container}>
        <Reveal className={styles.intro}>
          <p className={layout.eyebrow}>Install</p>
          <h2 id="install-title" className={`${layout.heading} ${layout.center}`}>
            Get GrowthTimer.
          </h2>
          <p className={`${layout.lead} ${layout.center}`}>
            Installers for Windows, macOS and Linux are on the releases page. It is free, and it asks for nothing.
          </p>
        </Reveal>
        <ul className={styles.os}>
          {INSTALL.map((item, i) => (
            <li key={item.os}>
              <Reveal className={styles.osCard} delay={i * 90}>
                <div data-mine={item.os === mine}>
                  <h3>
                    {item.name}
                    {item.os === mine && <span className={styles.badge}>Your system</span>}
                  </h3>
                  <p>{item.note}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
        <div className={styles.actions}>
          <a href={RELEASES_URL} rel="noopener" className={`${layout.btn} ${layout.primary}`}>
            Open the latest release
          </a>
          <a href={`${REPO_URL}/blob/main/CONTRIBUTING.md`} rel="noopener" className={`${layout.btn} ${layout.ghost}`}>
            Build it from source
          </a>
        </div>
      </div>
    </section>
  );
};

export default Install;
