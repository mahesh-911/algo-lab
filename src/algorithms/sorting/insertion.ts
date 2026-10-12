import type { SortCtx } from '../../core/SortContext';
import { QUADRATIC_LIMIT, type SortAlgorithm } from '../types';

function insertion<T>(ctx: SortCtx<T>): void {
  for (let i = 1; i < ctx.length; i++) {
    const key = ctx.get(i);
    let j = i - 1;
    while (j >= 0 && ctx.compareTo(j, key) > 0) { ctx.set(j + 1, ctx.get(j)); j--; }
    if (j + 1 !== i) ctx.set(j + 1, key);
  }
}

export const insertionSort: SortAlgorithm = {
  id: 'insertion', name: 'Insertion sort', kind: 'comparison', stable: true, inPlace: true,
  complexity: { best: 'O(n)', average: 'O(n²)', worst: 'O(n²)', space: 'O(1)' },
  maxBenchN: QUADRATIC_LIMIT, run: insertion,
};
