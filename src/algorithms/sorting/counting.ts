import type { SortCtx } from '../../core/SortContext';
import { pseudo } from '../../pseudocode/pseudo';
import { NO_LIMIT, type SortAlgorithm } from '../types';

export const MAX_KEY_RANGE = 10_000_000;

const { code, L } = pseudo({
  _range: 'min, max ← smallest and largest key; k ← max − min + 1',
  alloc: 'count ← k zeros; out ← new array of size n',
  _tally: 'for each x in a: count[x − min] += 1',
  _prefix: 'for r ← 1 to k − 1: count[r] += count[r − 1]   // where each key\'s block ends',
  _place: 'for i ← n − 1 down to 0: out[−−count[a[i] − min]] ← a[i]   // backwards: stable',
  copy: 'for i ← 0 to n − 1: a[i] ← out[i]',
  free: 'free count and out',
});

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

  ctx.line(L.alloc);
  ctx.alloc(range + n);
  const count = new Int32Array(range);
  for (let i = 0; i < n; i++) count[ctx.key(ctx.get(i)) - min]++;
  for (let r = 1; r < range; r++) count[r] += count[r - 1];
  const out = new Array<T>(n);
  for (let i = n - 1; i >= 0; i--) { // backwards => stable
    const v = ctx.get(i);
    out[--count[ctx.key(v) - min]] = v;
  }
  ctx.line(L.copy);
  for (let i = 0; i < n; i++) ctx.set(i, out[i]);
  ctx.line(L.free);
  ctx.free(range + n);
}

export const countingSort: SortAlgorithm = {
  id: 'counting', name: 'Counting sort', kind: 'integer', stable: true, inPlace: false,
  complexity: { best: 'O(n + k)', average: 'O(n + k)', worst: 'O(n + k)', space: 'O(n + k)' },
  maxBenchN: NO_LIMIT, run: counting, pseudocode: code,
};
