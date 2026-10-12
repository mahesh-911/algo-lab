import type { SortCtx } from '../../core/SortContext';
import { NO_LIMIT, type SortAlgorithm } from '../types';

const BASE = 256;

/** LSD radix sort, base 256. Negative keys handled by offsetting by the minimum. */
function radix<T>(ctx: SortCtx<T>): void {
  const n = ctx.length;
  if (n < 2) return;
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < n; i++) {
    const k = ctx.key(ctx.get(i));
    if (k < min) min = k;
    if (k > max) max = k;
  }
  const span = max - min;
  ctx.alloc(n + BASE);
  const out = new Array<T>(n);
  const count = new Int32Array(BASE);
  for (let exp = 1; Math.floor(span / exp) > 0; exp *= BASE) {
    count.fill(0);
    const digit = (v: T) => Math.floor((ctx.key(v) - min) / exp) % BASE;
    for (let i = 0; i < n; i++) count[digit(ctx.get(i))]++;
    for (let d = 1; d < BASE; d++) count[d] += count[d - 1];
    for (let i = n - 1; i >= 0; i--) { const v = ctx.get(i); out[--count[digit(v)]] = v; }
    for (let i = 0; i < n; i++) ctx.set(i, out[i]);
  }
  ctx.free(n + BASE);
}

export const radixSort: SortAlgorithm = {
  id: 'radix', name: 'Radix sort (LSD)', kind: 'integer', stable: true, inPlace: false,
  complexity: { best: 'O(d·(n + b))', average: 'O(d·(n + b))', worst: 'O(d·(n + b))', space: 'O(n + b)' },
  maxBenchN: NO_LIMIT, run: radix,
};
