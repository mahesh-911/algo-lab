import { mulberry32 } from '../../core/generators';
import type { SortCtx } from '../../core/SortContext';
import { NO_LIMIT, type SortAlgorithm } from '../types';

type PivotRule = 'random' | 'middle';

/**
 * Hoare partition. Recurses on the smaller side so stack depth stays O(log n).
 *  - 'random': pseudo-random pivot from a fixed seed, so runs are reproducible but no
 *    natural input pattern can force the O(n²) case.
 *  - 'middle': classic middle-element pivot. Fine on sorted/reversed input, but organ-pipe
 *    input puts the maximum in the middle every time, which makes it quadratic.
 */
function makeQuick(rule: PivotRule) {
  return function quick<T>(ctx: SortCtx<T>): void {
    const rng = mulberry32(0x9e3779b9 ^ ctx.length);
    const partition = (lo: number, hi: number): number => { // inclusive bounds
      const p = rule === 'middle' ? lo + ((hi - lo) >> 1) : lo + Math.floor(rng() * (hi - lo + 1));
      const pivot = ctx.get(p);
      ctx.mark(p, 'pivot');
      let i = lo - 1, j = hi + 1;
      for (;;) {
        do i++; while (ctx.compareTo(i, pivot) < 0);
        do j--; while (ctx.compareTo(j, pivot) > 0);
        if (i >= j) return j;
        ctx.swap(i, j);
      }
    };

    const sort = (lo: number, hi: number): void => {
      while (lo < hi) {
        ctx.range(lo, hi + 1);
        const p = partition(lo, hi);
        if (p - lo < hi - p) { sort(lo, p); lo = p + 1; }
        else { sort(p + 1, hi); hi = p; }
      }
    };

    sort(0, ctx.length - 1);
  };
}

export const quickSort: SortAlgorithm = {
  id: 'quick', name: 'Quick sort', kind: 'comparison', stable: false, inPlace: true,
  complexity: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n²), very unlikely', space: 'O(log n)' },
  maxBenchN: NO_LIMIT, run: makeQuick('random'),
};

export const quickSortMiddle: SortAlgorithm = {
  id: 'quick-middle', name: 'Quick sort (middle pivot)', kind: 'comparison', stable: false, inPlace: true,
  complexity: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n²), e.g. organ pipe', space: 'O(log n)' },
  maxBenchN: NO_LIMIT, run: makeQuick('middle'),
};
