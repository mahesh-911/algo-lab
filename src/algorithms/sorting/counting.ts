import type { SortCtx } from '../../core/SortContext';
import { NO_LIMIT, type SortAlgorithm } from '../types';

export const MAX_KEY_RANGE = 10_000_000;

function counting<T>(ctx: SortCtx<T>): void {
  const n = ctx.length;
  if (n < 2) return;
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < n; i++) {
    const k = ctx.key(ctx.get(i));
    if (k < min) min = k;
    if (k > max) max = k;
  }
  const range = max - min + 1;
  if (range > MAX_KEY_RANGE) throw new Error(`Key range ${range} is too large for counting sort`);

  ctx.alloc(range + n);
  const count = new Int32Array(range);
  for (let i = 0; i < n; i++) count[ctx.key(ctx.get(i)) - min]++;
  for (let r = 1; r < range; r++) count[r] += count[r - 1];
  const out = new Array<T>(n);
  for (let i = n - 1; i >= 0; i--) { // backwards => stable
    const v = ctx.get(i);
    out[--count[ctx.key(v) - min]] = v;
  }
  for (let i = 0; i < n; i++) ctx.set(i, out[i]);
  ctx.free(range + n);
}

export const countingSort: SortAlgorithm = {
  id: 'counting', name: 'Counting sort', kind: 'integer', stable: true, inPlace: false,
  complexity: { best: 'O(n + k)', average: 'O(n + k)', worst: 'O(n + k)', space: 'O(n + k)' },
  maxBenchN: NO_LIMIT, run: counting,
};
