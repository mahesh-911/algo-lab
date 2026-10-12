import type { SortCtx } from '../../core/SortContext';
import { QUADRATIC_LIMIT, type SortAlgorithm } from '../types';

function bubble<T>(ctx: SortCtx<T>): void {
  for (let end = ctx.length - 1; end > 0; end--) {
    let swapped = false;
    for (let i = 0; i < end; i++) {
      if (ctx.compare(i, i + 1) > 0) { ctx.swap(i, i + 1); swapped = true; }
    }
    if (!swapped) return; // early exit: O(n) on sorted input
  }
}

export const bubbleSort: SortAlgorithm = {
  id: 'bubble', name: 'Bubble sort', kind: 'comparison', stable: true, inPlace: true,
  complexity: { best: 'O(n)', average: 'O(n²)', worst: 'O(n²)', space: 'O(1)' },
  maxBenchN: QUADRATIC_LIMIT, run: bubble,
};
