/**
 * The end-of-phase alarm, the optional soft pre-warning, and the list of
 * bundled alarm sounds the settings dialog offers.
 */

export type SoundOption = { id: string; label: string; url: string };

// Every file in the folder is an alarm the user can pick; adding one needs no code.
const files = import.meta.glob<string>('/src/assets/sounds/*.mp3', { eager: true, import: 'default' });

const numberOf = (id: string) => Number(id.replace(/\D/g, ''));

export const SOUNDS: SoundOption[] = Object.entries(files)
  .map(([path, url]) => {
    const id = path.split('/').pop()!.replace(/\.mp3$/, '');
    return { id, label: `Sound ${numberOf(id)}`, url };
  })
  .sort((a, b) => numberOf(a.id) - numberOf(b.id));

/** The sound the app always used; kept as the default so nothing changes until the user picks another. */
export const DEFAULT_SOUND = 'sound_6';

export type AlarmSettings = {
  sound: string;
  /** 0-100, as the slider shows it. */
  volume: number;
  muted: boolean;
};

/**
 * Perceived loudness is closer to a square than to a straight line, so the
 * slider is squared: the useful range is spread over the whole travel instead
 * of being crammed into the first few percent. 26 gives the 0.07 the alarm
 * has always had.
 */
export const volumeToGain = (volume: number) => (Math.min(100, Math.max(0, volume)) / 100) ** 2;

let current: HTMLAudioElement | undefined;

/** Plays the chosen alarm (or a preview of it), unless muted. A previous one still sounding is cut off. */
export const playAlarm = ({ sound, volume, muted }: AlarmSettings) => {
  if (muted) return;
  const url = (SOUNDS.find((option) => option.id === sound) ?? SOUNDS.find((option) => option.id === DEFAULT_SOUND))?.url;
  if (!url) return;

  current?.pause();
  const alarm = new Audio(url);
  alarm.volume = volumeToGain(volume);
  current = alarm;
  alarm.play().catch(() => {
    // Autoplay can be blocked; the visual phase change is still shown.
  });
};

/** Two gentle notes, synthesised so no extra audio file ships. Quieter than the alarm and clearly different from it. */
const NOTES_HZ = [523.25, 659.25];
const NOTE_SECONDS = 0.7;
const SOFTNESS = 0.5;

export const playPreWarning = ({ volume, muted }: Pick<AlarmSettings, 'volume' | 'muted'>) => {
  if (muted || typeof AudioContext === 'undefined') return;
  try {
    const context = new AudioContext();
    const peak = volumeToGain(volume) * SOFTNESS;
    NOTES_HZ.forEach((hz, i) => {
      const start = context.currentTime + i * 0.35;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = hz;
      // A short fade-in and a long fade-out, so it never clicks.
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0001), start + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + NOTE_SECONDS);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + NOTE_SECONDS);
    });
    window.setTimeout(() => void context.close(), (NOTE_SECONDS + 0.5) * 1000);
  } catch {
    // No audio device or the context was refused: the warning is only a courtesy.
  }
};
