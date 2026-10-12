import type { Step } from './Step';

export interface Metrics {
  steps: number;
  comparisons: number;
  swaps: number;
  writes: number;
  auxCurrent: number;
  auxPeak: number; // peak auxiliary elements (declared via alloc/free)
}

export const emptyMetrics = (): Metrics => ({
  steps: 0, comparisons: 0, swaps: 0, writes: 0, auxCurrent: 0, auxPeak: 0,
});

/** Metrics are derived from the step stream only — never from inside algorithms. */
export function accumulate<T>(m: Metrics, s: Step<T>): void {
  m.steps++;
  switch (s.type) {
    case 'compare':
    case 'compareValue': m.comparisons++; break;
    case 'swap': m.swaps++; break;
    case 'write': m.writes++; break;
    case 'alloc':
      m.auxCurrent += s.size;
      if (m.auxCurrent > m.auxPeak) m.auxPeak = m.auxCurrent;
      break;
    case 'free': m.auxCurrent -= s.size; break;
    default: break;
  }
}
