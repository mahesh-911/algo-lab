import type { SortCtx } from '../../core/SortContext';
import { NO_LIMIT, type SortAlgorithm } from '../types';

/**
 * Hoare partition with middle pivot. Handles sorted and all-equal inputs in
 * O(n log n). Recurses on the smaller side so stack depth stays O(log n).
 */
function quick<T>(ctx: SortCtx<T>): void {
  const partition = (lo: number, hi: number): number => { // inclusive bounds
    const mid = lo + ((hi - lo) >> 1);
    const pivot = ctx.get(mid);
    ctx.mark(mid, 'pivot');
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
}

export const quickSort: SortAlgorithm = {
  id: 'quick', name: 'Quick sort', kind: 'comparison', stable: false, inPlace: true,
  complexity: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n²)', space: 'O(log n)' },
  maxBenchN: NO_LIMIT, run: quick,
};
