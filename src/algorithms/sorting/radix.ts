import type { SortCtx } from '../../core/SortContext';
import { pseudo } from '../../pseudocode/pseudo';
import { NO_LIMIT, type SortAlgorithm } from '../types';

const BASE = 256;

const { code, L } = pseudo({
  _span: 'min ← smallest key; span ← largest − min',
  alloc: 'count ← 256 zeros; out ← new array of size n',
  _digits: 'for exp ← 1, 256, 256², … while span / exp > 0   // least significant byte first',
  _tally: '  count each element\'s digit ((key − min) / exp) mod 256',
  _prefix: '  turn the counts into block ends (prefix sums)',
  _place: '  for i ← n − 1 down to 0: out[−−count[digit(a[i])]] ← a[i]   // stable',
  copy: '  for i ← 0 to n − 1: a[i] ← out[i]',
  free: 'free count and out',
});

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
  ctx.line(L.alloc);
  ctx.alloc(n + BASE);
  const out = new Array<T>(n);
  const count = new Int32Array(BASE);
  for (let exp = 1; Math.floor(span / exp) > 0; exp *= BASE) {
    count.fill(0);
    const digit = (v: T) => Math.floor((ctx.key(v) - min) / exp) % BASE;
    for (let i = 0; i < n; i++) count[digit(ctx.get(i))]++;
    for (let d = 1; d < BASE; d++) count[d] += count[d - 1];
    for (let i = n - 1; i >= 0; i--) { const v = ctx.get(i); out[--count[digit(v)]] = v; }
    ctx.line(L.copy);
    for (let i = 0; i < n; i++) ctx.set(i, out[i]);
  }
  ctx.line(L.free);
  ctx.free(n + BASE);
}

export const radixSort: SortAlgorithm = {
  id: 'radix', name: 'Radix sort (LSD)', kind: 'integer', stable: true, inPlace: false,
  complexity: { best: 'O(d·(n + b))', average: 'O(d·(n + b))', worst: 'O(d·(n + b))', space: 'O(n + b)' },
  maxBenchN: NO_LIMIT, run: radix, pseudocode: code,
};
