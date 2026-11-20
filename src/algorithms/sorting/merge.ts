import type { SortCtx } from '../../core/SortContext';
import { pseudo } from '../../pseudocode/pseudo';
import { NO_LIMIT, type SortAlgorithm } from '../types';

const { code, L } = pseudo({
  alloc: 'aux ← new array of size n',
  _fn: 'function sort(lo, hi)   // sorts a[lo..hi)',
  _base: '  if hi − lo < 2: return',
  _rec: '  mid ← (lo + hi) / 2; sort(lo, mid); sort(mid, hi)',
  range: '  merge a[lo..mid) and a[mid..hi):',
  _copy: '    copy a[lo..hi) into aux; i ← lo; j ← mid',
  _loop: '    for k ← lo to hi − 1',
  leftDone: '      if the left half is used up: a[k] ← aux[j++]',
  rightDone: '      else if the right half is used up: a[k] ← aux[i++]',
  cmp: '      else if aux[j] < aux[i]',
  takeRight: '        a[k] ← aux[j++]',
  takeLeft: '      else a[k] ← aux[i++]   // ties take the left: stable',
  free: 'sort(0, n); free aux',
});

function merge<T>(ctx: SortCtx<T>): void {
  const n = ctx.length;
  if (n < 2) return;
  const aux = new Array<T>(n);
  ctx.line(L.alloc);
  ctx.alloc(n);

  const sort = (lo: number, hi: number): void => { // [lo, hi)
    if (hi - lo < 2) return;
    const mid = lo + ((hi - lo) >> 1);
    sort(lo, mid);
    sort(mid, hi);
    ctx.line(L.range);
    ctx.range(lo, hi);
    for (let k = lo; k < hi; k++) aux[k] = ctx.get(k);
    let i = lo, j = mid;
    for (let k = lo; k < hi; k++) {
      if (i >= mid) { ctx.line(L.leftDone); ctx.set(k, aux[j++]); }
      else if (j >= hi) { ctx.line(L.rightDone); ctx.set(k, aux[i++]); }
      else {
        ctx.line(L.cmp);
        // strict < keeps equal elements in left-first order => stable
        if (ctx.compareValues(aux[j], aux[i], j, i) < 0) { ctx.line(L.takeRight); ctx.set(k, aux[j++]); }
        else { ctx.line(L.takeLeft); ctx.set(k, aux[i++]); }
      }
    }
  };

  sort(0, n);
  ctx.line(L.free);
  ctx.free(n);
}

export const mergeSort: SortAlgorithm = {
  id: 'merge', name: 'Merge sort', kind: 'comparison', stable: true, inPlace: false,
  complexity: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n log n)', space: 'O(n)' },
  maxBenchN: NO_LIMIT, run: merge, pseudocode: code,
};
