import { pseudo } from '../../pseudocode/pseudo';
import type { SortCtx } from '../../core/SortContext';
import { QUADRATIC_LIMIT, type SortAlgorithm } from '../types';

const { code, L } = pseudo({
  _outer: 'for end ← n − 1 down to 1',
  _flag: '  swapped ← false',
  _inner: '  for i ← 0 to end − 1',
  cmp: '    if a[i] > a[i + 1]',
  swap: '      swap a[i], a[i + 1]; swapped ← true',
  _exit: '  if not swapped: stop   // already sorted',
});

function bubble<T>(ctx: SortCtx<T>): void {
  for (let end = ctx.length - 1; end > 0; end--) {
    let swapped = false;
    for (let i = 0; i < end; i++) {
      ctx.line(L.cmp);
      if (ctx.compare(i, i + 1) > 0) { ctx.line(L.swap); ctx.swap(i, i + 1); swapped = true; }
    }
    if (!swapped) return; // early exit: O(n) on sorted input
  }
}

export const bubbleSort: SortAlgorithm = {
  id: 'bubble', name: 'Bubble sort', kind: 'comparison', stable: true, inPlace: true,
  complexity: { best: 'O(n)', average: 'O(n²)', worst: 'O(n²)', space: 'O(1)' },
  maxBenchN: QUADRATIC_LIMIT, run: bubble, pseudocode: code,
};
