import { pseudo } from '../../pseudocode/pseudo';
import type { SortCtx } from '../../core/SortContext';
import { QUADRATIC_LIMIT, type SortAlgorithm } from '../types';

const { code, L } = pseudo({
  _outer: 'for i ← 1 to n − 1',
  _key: '  key ← a[i]; j ← i − 1',
  cmp: '  while j ≥ 0 and a[j] > key',
  shift: '    a[j + 1] ← a[j]; j ← j − 1   // shift right',
  place: '  a[j + 1] ← key',
});

function insertion<T>(ctx: SortCtx<T>): void {
  for (let i = 1; i < ctx.length; i++) {
    const key = ctx.get(i);
    let j = i - 1;
    for (;;) {
      ctx.line(L.cmp);
      if (!(j >= 0 && ctx.compareTo(j, key) > 0)) break;
      ctx.line(L.shift);
      ctx.set(j + 1, ctx.get(j)); j--;
    }
    ctx.line(L.place);
    if (j + 1 !== i) ctx.set(j + 1, key);
  }
}

export const insertionSort: SortAlgorithm = {
  id: 'insertion', name: 'Insertion sort', kind: 'comparison', stable: true, inPlace: true,
  complexity: { best: 'O(n)', average: 'O(n²)', worst: 'O(n²)', space: 'O(1)' },
  maxBenchN: QUADRATIC_LIMIT, run: insertion, pseudocode: code,
};
