import { mulberry32 } from '../../core/generators';
import type { SortCtx } from '../../core/SortContext';
import { pseudo } from '../../pseudocode/pseudo';
import { NO_LIMIT, type SortAlgorithm } from '../types';

type PivotRule = 'random' | 'middle';

const quickPseudo = (rule: PivotRule) => pseudo({
  _fn: 'function quicksort(lo, hi)   // sorts a[lo..hi]',
  _loop: '  while lo < hi',
  range: '    p ← partition(lo, hi)',
  _recurse: '    recurse on the smaller side, loop on the larger   // O(log n) stack',
  _pfn: 'function partition(lo, hi)   // Hoare',
  pivot: rule === 'middle' ? '  pivot ← a[(lo + hi) / 2]' : '  pivot ← a[a random index in lo..hi − 1]   // never the last',
  _init: '  i ← lo − 1; j ← hi + 1',
  _repeat: '  repeat',
  left: '    do i ← i + 1 while a[i] < pivot',
  right: '    do j ← j − 1 while a[j] > pivot',
  _done: '    if i ≥ j: return j',
  swap: '    swap a[i], a[j]',
});

/**
 * Hoare partition. Recurses on the smaller side so stack depth stays O(log n).
 *  - 'random': pseudo-random pivot from a fixed seed, so runs are reproducible but no
 *    natural input pattern can force the O(n²) case.
 *  - 'middle': classic middle-element pivot. Fine on sorted/reversed input, but organ-pipe
 *    input puts the maximum in the middle every time, which makes it quadratic.
 */
function makeQuick(rule: PivotRule) {
  const { L } = quickPseudo(rule);
  return function quick<T>(ctx: SortCtx<T>): void {
    const rng = mulberry32(0x9e3779b9 ^ ctx.length);
    const partition = (lo: number, hi: number): number => { // inclusive bounds
      // Never the last element: with pivot a[hi], Hoare can return hi and the partition makes no progress.
      const p = rule === 'middle' ? lo + ((hi - lo) >> 1) : lo + Math.floor(rng() * (hi - lo));
      const pivot = ctx.get(p);
      ctx.line(L.pivot);
      ctx.mark(p, 'pivot');
      let i = lo - 1, j = hi + 1;
      for (;;) {
        ctx.line(L.left);
        do i++; while (ctx.compareTo(i, pivot) < 0);
        ctx.line(L.right);
        do j--; while (ctx.compareTo(j, pivot) > 0);
        if (i >= j) return j;
        ctx.line(L.swap);
        ctx.swap(i, j);
      }
    };

    const sort = (lo: number, hi: number): void => {
      while (lo < hi) {
        ctx.line(L.range);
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
  maxBenchN: NO_LIMIT, run: makeQuick('random'), pseudocode: quickPseudo('random').code,
};

export const quickSortMiddle: SortAlgorithm = {
  id: 'quick-middle', name: 'Quick sort (middle pivot)', kind: 'comparison', stable: false, inPlace: true,
  complexity: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n²), e.g. organ pipe', space: 'O(log n)' },
  maxBenchN: NO_LIMIT, run: makeQuick('middle'), pseudocode: quickPseudo('middle').code,
};
