import type { SortCtx } from '../../core/SortContext';
import { pseudo } from '../../pseudocode/pseudo';
import { NO_LIMIT, type SortAlgorithm } from '../types';

/** Ciura's gap sequence, extended by ×2.25 for large n. */
function gapsFor(n: number): number[] {
  const gaps = [1, 4, 10, 23, 57, 132, 301, 701];
  while (gaps[gaps.length - 1] < n) gaps.push(Math.floor(gaps[gaps.length - 1] * 2.25));
  return gaps.filter((g) => g < n).reverse();
}

const { code, L } = pseudo({
  _gaps: 'for gap in …, 57, 23, 10, 4, 1   // Ciura\'s gaps, largest first',
  _outer: '  for i ← gap to n − 1   // insertion sort on every gap-th element',
  _tmp: '    tmp ← a[i]; j ← i',
  cmp: '    while j ≥ gap and a[j − gap] > tmp',
  shift: '      a[j] ← a[j − gap]; j ← j − gap',
  place: '    a[j] ← tmp',
});

function shell<T>(ctx: SortCtx<T>): void {
  const n = ctx.length;
  for (const gap of gapsFor(n)) {
    for (let i = gap; i < n; i++) {
      const tmp = ctx.get(i);
      let j = i;
      for (;;) {
        ctx.line(L.cmp);
        if (!(j >= gap && ctx.compareTo(j - gap, tmp) > 0)) break;
        ctx.line(L.shift);
        ctx.set(j, ctx.get(j - gap)); j -= gap;
      }
      ctx.line(L.place);
      if (j !== i) ctx.set(j, tmp);
    }
  }
}

export const shellSort: SortAlgorithm = {
  id: 'shell', name: 'Shell sort', kind: 'comparison', stable: false, inPlace: true,
  complexity: { best: 'O(n log n)', average: '~O(n^1.3)', worst: 'unknown (Ciura gaps)', space: 'O(1)' },
  maxBenchN: NO_LIMIT, run: shell, pseudocode: code,
};
