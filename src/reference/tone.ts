/** Rough colour band for a Big-O string, used to make the cheat sheet scannable. */
export type Tone = 'good' | 'ok' | 'bad' | 'neutral';

export function toneOf(cost: string): Tone {
  const m = /O\((.*)\)/.exec(cost);
  if (!m) return 'neutral';
  const inner = m[1].replace(/\s+/g, ' ').trim();
  if (/^(1|α\(n\)|log n|L|degree( of u)?)$/.test(inner)) return 'good';
  if (/[²³ⁿ^]|·|\bV ?E\b/.test(inner)) return 'bad';
  return 'ok';
}

export const TONE_LABELS: Record<Exclude<Tone, 'neutral'>, string> = {
  good: 'constant or logarithmic',
  ok: 'linear to n log n',
  bad: 'quadratic, product or exponential',
};
