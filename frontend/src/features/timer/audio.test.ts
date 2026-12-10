import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SOUND, SOUNDS, playAlarm, playPreWarning, volumeToGain } from './audio';

const instances: { src: string; volume: number; play: ReturnType<typeof vi.fn>; pause: ReturnType<typeof vi.fn> }[] = [];

class AudioStub {
  volume = 1;
  play = vi.fn(() => Promise.resolve());
  pause = vi.fn();
  src: string;
  constructor(src: string) {
    this.src = src;
    instances.push(this);
  }
}

describe('sounds', () => {
  it('lists every bundled alarm in numeric order', () => {
    expect(SOUNDS).toHaveLength(11);
    expect(SOUNDS.map((s) => s.id).slice(0, 3)).toEqual(['sound_1', 'sound_2', 'sound_3']);
    expect(SOUNDS.at(-1)!.id).toBe('sound_11');
    expect(SOUNDS.every((s) => s.url.length > 0 && s.label.startsWith('Sound '))).toBe(true);
  });

  it('keeps the original alarm as the default', () => {
    expect(SOUNDS.some((s) => s.id === DEFAULT_SOUND)).toBe(true);
  });
});

describe('volumeToGain', () => {
  it('maps the slider to a gain between 0 and 1, spread more evenly than a straight line', () => {
    expect(volumeToGain(0)).toBe(0);
    expect(volumeToGain(100)).toBe(1);
    expect(volumeToGain(50)).toBeCloseTo(0.25);
    expect(volumeToGain(26)).toBeCloseTo(0.07, 2);
  });

  it('never leaves the 0-1 range', () => {
    expect(volumeToGain(-10)).toBe(0);
    expect(volumeToGain(500)).toBe(1);
  });
});

describe('playAlarm', () => {
  beforeEach(() => vi.stubGlobal('Audio', AudioStub));
  afterEach(() => {
    instances.length = 0;
    vi.unstubAllGlobals();
  });

  it('plays the chosen sound at the chosen volume', () => {
    playAlarm({ sound: 'sound_2', volume: 50, muted: false });

    expect(instances).toHaveLength(1);
    expect(instances[0].src).toBe(SOUNDS.find((s) => s.id === 'sound_2')!.url);
    expect(instances[0].volume).toBeCloseTo(0.25);
    expect(instances[0].play).toHaveBeenCalled();
  });

  it('is silent when muted', () => {
    playAlarm({ sound: 'sound_2', volume: 50, muted: true });

    expect(instances).toHaveLength(0);
  });

  it('falls back to the default sound for an unknown id', () => {
    playAlarm({ sound: 'sound_99', volume: 50, muted: false });

    expect(instances[0].src).toBe(SOUNDS.find((s) => s.id === DEFAULT_SOUND)!.url);
  });

  it('cuts off the previous sound so previews do not pile up', () => {
    playAlarm({ sound: 'sound_1', volume: 50, muted: false });
    playAlarm({ sound: 'sound_2', volume: 50, muted: false });

    expect(instances[0].pause).toHaveBeenCalled();
  });

  it('survives a blocked autoplay', async () => {
    vi.stubGlobal(
      'Audio',
      class {
        volume = 1;
        pause() {}
        play() {
          return Promise.reject(new Error('NotAllowedError'));
        }
      }
    );

    expect(() => playAlarm({ sound: 'sound_1', volume: 50, muted: false })).not.toThrow();
    await Promise.resolve();
  });
});

describe('playPreWarning', () => {
  afterEach(() => vi.unstubAllGlobals());

  const contextStub = () => {
    const oscillator = { type: '', frequency: { value: 0 }, connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
    const gain = { gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn() };
    oscillator.connect.mockReturnValue(gain);
    gain.connect.mockReturnValue(undefined);
    const context = {
      currentTime: 0,
      destination: {},
      createOscillator: vi.fn(() => oscillator),
      createGain: vi.fn(() => gain),
      close: vi.fn(),
    };
    return { context, oscillator, gain };
  };

  it('plays two soft notes, quieter than the alarm at the same volume', () => {
    const { context, gain } = contextStub();
    vi.stubGlobal('AudioContext', function () {
      return context;
    });

    playPreWarning({ volume: 100, muted: false });

    expect(context.createOscillator).toHaveBeenCalledTimes(2);
    const peaks = gain.gain.exponentialRampToValueAtTime.mock.calls.map((call: unknown[]) => call[0] as number);
    expect(Math.max(...peaks)).toBeLessThan(volumeToGain(100));
  });

  it('is silent when muted', () => {
    const { context } = contextStub();
    vi.stubGlobal('AudioContext', function () {
      return context;
    });

    playPreWarning({ volume: 100, muted: true });

    expect(context.createOscillator).not.toHaveBeenCalled();
  });

  it('does nothing where there is no audio support, and never throws', () => {
    expect(() => playPreWarning({ volume: 100, muted: false })).not.toThrow();

    vi.stubGlobal('AudioContext', function () {
      throw new Error('no device');
    });
    expect(() => playPreWarning({ volume: 100, muted: false })).not.toThrow();
  });
});
