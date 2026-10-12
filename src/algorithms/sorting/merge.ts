import type { SortCtx } from '../../core/SortContext';
import { NO_LIMIT, type SortAlgorithm } from '../types';

function merge<T>(ctx: SortCtx<T>): void {
  const n = ctx.length;
  if (n < 2) return;
  const aux = new Array<T>(n);
  ctx.alloc(n);

  const sort = (lo: number, hi: number): void => { // [lo, hi)
    if (hi - lo < 2) return;
    const mid = lo + ((hi - lo) >> 1);
    sort(lo, mid);
    sort(mid, hi);
    ctx.range(lo, hi);
    for (let k = lo; k < hi; k++) aux[k] = ctx.get(k);
    let i = lo, j = mid;
    for (let k = lo; k < hi; k++) {
      if (i >= mid) ctx.set(k, aux[j++]);
      else if (j >= hi) ctx.set(k, aux[i++]);
      // strict < keeps equal elements in left-first order => stable
      else if (ctx.compareValues(aux[j], aux[i], j, i) < 0) ctx.set(k, aux[j++]);
      else ctx.set(k, aux[i++]);
    }
  };

  sort(0, n);
  ctx.free(n);
}

export const mergeSort: SortAlgorithm = {
  id: 'merge', name: 'Merge sort', kind: 'comparison', stable: true, inPlace: false,
  complexity: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n log n)', space: 'O(n)' },
  maxBenchN: NO_LIMIT, run: merge,
};
