/** Short, screen-free ideas for a break. Fixed in the app: no network, nothing to configure. */
export const BREAK_TIPS = [
  'Stand up and stretch your back and shoulders.',
  'Drink a glass of water.',
  'Look at something 20 feet (6 m) away for 20 seconds, to rest your eyes (20-20-20).',
  'Take a short walk, even just to another room.',
  'Tidy your desk for a minute.',
  'Leave every screen alone, the phone included.',
  'Roll your neck and wrists gently.',
  'Look out of a window and let your eyes rest.',
  'Take a few slow, deep breaths.',
  'Blink slowly a few times and look away from the monitor.',
] as const;

/** A tip other than `previous`, so two breaks in a row never say the same thing. */
export const nextTip = (previous: string | null, random: () => number = Math.random): string => {
  const candidates = BREAK_TIPS.filter((tip) => tip !== previous);
  return candidates[Math.min(candidates.length - 1, Math.floor(random() * candidates.length))];
};
