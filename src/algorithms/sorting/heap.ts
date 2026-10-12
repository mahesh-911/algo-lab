import type { SortCtx } from '../../core/SortContext';
import { NO_LIMIT, type SortAlgorithm } from '../types';

function heap<T>(ctx: SortCtx<T>): void {
  const n = ctx.length;
  const siftDown = (start: number, size: number): void => {
    let i = start;
    for (;;) {
      const l = 2 * i + 1;
      if (l >= size) return;
      let largest = i;
      if (ctx.compare(l, largest) > 0) largest = l;
      const r = l + 1;
      if (r < size && ctx.compare(r, largest) > 0) largest = r;
      if (largest === i) return;
      ctx.swap(i, largest);
      i = largest;
    }
  };
  for (let i = (n >> 1) - 1; i >= 0; i--) siftDown(i, n);
  for (let end = n - 1; end > 0; end--) {
    ctx.swap(0, end);
    siftDown(0, end);
  }
}

export const heapSort: SortAlgorithm = {
  id: 'heap', name: 'Heap sort', kind: 'comparison', stable: false, inPlace: true,
  complexity: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n log n)', space: 'O(1)' },
  maxBenchN: NO_LIMIT, run: heap,
};
