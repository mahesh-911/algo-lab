import { pseudo } from '../../pseudocode/pseudo';
import type { SortCtx } from '../../core/SortContext';
import { QUADRATIC_LIMIT, type SortAlgorithm } from '../types';

const { code, L } = pseudo({
  _outer: 'for i ← 0 to n − 2',
  _min: '  min ← i',
  _inner: '  for j ← i + 1 to n − 1',
  cmp: '    if a[j] < a[min]: min ← j',
  swap: '  swap a[i], a[min]',
});

function selection<T>(ctx: SortCtx<T>): void {
  const n = ctx.length;
  for (let i = 0; i < n - 1; i++) {
    let min = i;
    ctx.line(L.cmp);
    for (let j = i + 1; j < n; j++) if (ctx.compare(j, min) < 0) min = j;
    ctx.line(L.swap);
    if (min !== i) ctx.swap(i, min);
  }
}

export const selectionSort: SortAlgorithm = {
  id: 'selection', name: 'Selection sort', kind: 'comparison', stable: false, inPlace: true,
  complexity: { best: 'O(n²)', average: 'O(n²)', worst: 'O(n²)', space: 'O(1)' },
  maxBenchN: QUADRATIC_LIMIT, run: selection, pseudocode: code,
};
