import { useCallback, useRef, useState, type CSSProperties } from 'react';
import { useScrollProgress } from './hooks/useScrollProgress';
import ScrubVideo, { type Scrubber } from './ScrubVideo';
import { BEATS, REPO_URL } from './content';
import { activeIndex, trackProgress } from './scroll';
import layout from './layout.module.css';
import styles from './Journey.module.css';

const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`;

/**
 * The opening: a tall track with a pinned stage. The clock video's playhead follows the scroll
 * and the copy changes with it, one beat per slice of the track.
 */
const Journey = () => {
  const trackRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const scrubRef = useRef<Scrubber>(null);
  const [active, setActive] = useState(0);

  const onProgress = useCallback((progress: number) => {
    scrubRef.current?.setProgress(progress);
    stageRef.current?.style.setProperty('--p', String(progress));
    setActive(activeIndex(progress, BEATS.length));
  }, []);
  useScrollProgress(trackRef, trackProgress, onProgress);

  return (
    <section
      id="top"
      ref={trackRef}
      className={styles.track}
      style={{ '--beats': BEATS.length } as CSSProperties}
      aria-label="Introduction"
    >
      <div ref={stageRef} className={styles.stage}>
        <ScrubVideo
          src={asset('video/clock.mp4')}
          mobileSrc={asset('video/clock-m.mp4')}
          poster={asset('video/clock-poster.jpg')}
          mobilePoster={asset('video/clock-poster-m.jpg')}
          scrubRef={scrubRef}
        />
        <div className={styles.scrim} />

        {BEATS.map((beat, i) => (
          <div key={beat.label} className={styles.beat} data-active={i === active}>
            <div className={styles.copy}>
              <p className={styles.eyebrow}>{i === 0 ? 'Free and open source' : beat.label}</p>
              {i === 0 ? (
                <h1 className={`${styles.title} ${styles.hero}`}>{beat.title}</h1>
              ) : (
                <h2 className={styles.title}>{beat.title}</h2>
              )}
              <p className={styles.body}>{beat.body}</p>
              {i === 0 && (
                <>
                  <div className={styles.actions}>
                    <a
                      href="#install"
                      className={`${layout.btn} ${styles.primary}`}
                      tabIndex={active === 0 ? 0 : -1}
                    >
                      Download
                    </a>
                    <a
                      href={REPO_URL}
                      rel="noopener"
                      className={`${layout.btn} ${styles.ghost}`}
                      tabIndex={active === 0 ? 0 : -1}
                    >
                      Read the source
                    </a>
                  </div>
                  <p className={styles.cue} aria-hidden="true">
                    Scroll
                  </p>
                </>
              )}
            </div>
          </div>
        ))}

        <ol className={styles.rail} aria-hidden="true">
          {BEATS.map((beat, i) => (
            <li key={beat.label} data-active={i === active}>
              <span>{beat.label}</span>
            </li>
          ))}
        </ol>
        <div className={styles.sand} aria-hidden="true" />
      </div>
    </section>
  );
};

export default Journey;
