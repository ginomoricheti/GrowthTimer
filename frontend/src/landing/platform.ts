export type Os = 'windows' | 'macos' | 'linux' | 'other';

/** Best guess at the desktop system a visitor is on; phones and tablets are `other`. */
export const detectOs = (userAgent: string): Os => {
  const ua = userAgent.toLowerCase();
  if (/android|iphone|ipad|ipod|cros/.test(ua)) return 'other';
  if (ua.includes('windows')) return 'windows';
  if (ua.includes('mac os') || ua.includes('macintosh')) return 'macos';
  if (ua.includes('linux') || ua.includes('x11')) return 'linux';
  return 'other';
};
