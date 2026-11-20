import type { SortCtx } from '../../core/SortContext';
import { pseudo } from '../../pseudocode/pseudo';
import { NO_LIMIT, type SortAlgorithm } from '../types';

const { code, L } = pseudo({
  _build: 'for i ← n/2 − 1 down to 0: siftDown(i, n)   // build a max-heap in O(n)',
  _extract: 'for end ← n − 1 down to 1',
  swapMax: '  swap a[0], a[end]   // the largest goes to its final place',
  _resift: '  siftDown(0, end)',
  _fn: 'function siftDown(i, size)',
  _loop: '  while i has a child (2i + 1 < size)',
  left: '    largest ← i; if a[left] > a[largest]: largest ← left',
  right: '    if right < size and a[right] > a[largest]: largest ← right',
  _stop: '    if largest = i: return   // heap order holds',
  swap: '    swap a[i], a[largest]; i ← largest',
});

function heap<T>(ctx: SortCtx<T>): void {
  const n = ctx.length;
  const siftDown = (start: number, size: number): void => {
    let i = start;
    for (;;) {
      const l = 2 * i + 1;
      if (l >= size) return;
      let largest = i;
      ctx.line(L.left);
      if (ctx.compare(l, largest) > 0) largest = l;
      const r = l + 1;
      ctx.line(L.right);
      if (r < size && ctx.compare(r, largest) > 0) largest = r;
      if (largest === i) return;
      ctx.line(L.swap);
      ctx.swap(i, largest);
      i = largest;
    }
  };
  for (let i = (n >> 1) - 1; i >= 0; i--) siftDown(i, n);
  for (let end = n - 1; end > 0; end--) {
    ctx.line(L.swapMax);
    ctx.swap(0, end);
    siftDown(0, end);
  }
}

export const heapSort: SortAlgorithm = {
  id: 'heap', name: 'Heap sort', kind: 'comparison', stable: false, inPlace: true,
  complexity: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n log n)', space: 'O(1)' },
  maxBenchN: NO_LIMIT, run: heap, pseudocode: code,
};
