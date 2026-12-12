import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { usePrefersReducedMotion } from './hooks/usePrefersReducedMotion';
import { easeToward } from './scroll';
import styles from './ScrubVideo.module.css';

export type Scrubber = { setProgress: (progress: number) => void };

type ScrubVideoProps = {
  /** The wide render, and the square one shown on a portrait phone (see ScrubVideo.module.css). */
  src: string;
  mobileSrc: string;
  poster: string;
  mobilePoster: string;
  scrubRef: Ref<Scrubber>;
};

// Keep in step with the portrait rule in ScrubVideo.module.css.
const PHONE_QUERY = '(max-width: 800px) and (orientation: portrait)';

/**
 * A silent video whose playhead follows a progress value (0..1) instead of the clock.
 * The file is fetched as a Blob first: blob URLs are always seekable, while some static hosts
 * ignore byte-range requests, which would pin every seek to frame 0.
 */
const ScrubVideo = ({ src, mobileSrc, poster, mobilePoster, scrubRef }: ScrubVideoProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const wake = useRef<() => void>(() => {});
  const target = useRef(0);
  const reduced = usePrefersReducedMotion();
  const [phone] = useState(() => window.matchMedia(PHONE_QUERY).matches);
  const posterUrl = phone ? mobilePoster : poster;

  useImperativeHandle(scrubRef, () => ({
    setProgress: (progress) => {
      target.current = progress;
      wake.current();
    },
  }));

  useEffect(() => {
    const video = videoRef.current;
    if (!video || reduced) return;

    let shown = target.current;
    let frame = 0;
    const step = () => {
      frame = 0;
      const { duration } = video;
      if (!Number.isFinite(duration) || duration === 0) return;
      shown = easeToward(shown, target.current);
      const time = Math.min(shown * duration, duration - 0.04);
      // Never queue a seek while the decoder is still busy with the previous one.
      if (!video.seeking && Math.abs(video.currentTime - time) > 0.008) video.currentTime = time;
      if (shown !== target.current || video.seeking) frame = requestAnimationFrame(step);
    };
    const kick = () => {
      if (!frame) frame = requestAnimationFrame(step);
    };
    wake.current = kick;

    const url = phone ? mobileSrc : src;
    let objectUrl = '';
    let cancelled = false;
    fetch(url)
      .then((response) => response.blob())
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        video.src = objectUrl;
      })
      .catch(() => {
        if (!cancelled) video.src = url;
      });

    // iOS paints no seeked frame for a video that was never played: prime it on the first touch.
    const prime = () => void video.play().then(() => video.pause()).catch(() => {});
    window.addEventListener('pointerdown', prime, { once: true, passive: true });

    video.addEventListener('loadedmetadata', kick);
    video.addEventListener('seeked', kick);
    return () => {
      cancelled = true;
      if (frame) cancelAnimationFrame(frame);
      wake.current = () => {};
      window.removeEventListener('pointerdown', prime);
      video.removeEventListener('loadedmetadata', kick);
      video.removeEventListener('seeked', kick);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src, mobileSrc, phone, reduced]);

  if (reduced) return <img className={styles.media} src={posterUrl} alt="" />;

  return <video ref={videoRef} className={styles.media} poster={posterUrl} muted playsInline preload="auto" aria-hidden="true" />;
};

export default ScrubVideo;
