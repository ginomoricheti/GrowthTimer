import type { IntentionGet } from '@/shared/types';

/** The intentions for `today` and those left over from days before it, as they come (oldest day first). */
export const splitByDay = (intentions: IntentionGet[], today: string) => ({
  today: intentions.filter((intention) => intention.day >= today),
  earlier: intentions.filter((intention) => intention.day < today),
});
