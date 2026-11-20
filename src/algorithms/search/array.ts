import { pseudo } from '../../pseudocode/pseudo';
import type { ArraySearch } from '../searchTypes';

const lin = pseudo({
  _loop: 'for i ← 0 to n − 1',
  probe: '  if a[i] = x: return i',
  answer: 'return not found',
});
const bin = pseudo({
  range: 'lo ← 0; hi ← n   // candidates are a[lo..hi)',
  _loop: 'while lo < hi',
  probe: '  mid ← lo + (hi − lo) / 2; compare a[mid] with x',
  answer: '  if a[mid] = x: return mid',
  narrow: '  if a[mid] < x: lo ← mid + 1 else hi ← mid',
  missing: 'return not found',
});
const lower = pseudo({
  range: 'lo ← 0; hi ← n',
  _loop: 'while lo < hi',
  probe: '  mid ← lo + (hi − lo) / 2',
  narrow: '  if a[mid] < x: lo ← mid + 1 else hi ← mid   // never stops early',
  answer: 'return lo   // the first index with a[i] ≥ x (n if none)',
});
const upper = pseudo({
  range: 'lo ← 0; hi ← n',
  _loop: 'while lo < hi',
  probe: '  mid ← lo + (hi − lo) / 2',
  narrow: '  if a[mid] ≤ x: lo ← mid + 1 else hi ← mid',
  answer: 'return lo   // the first index with a[i] > x (n if none)',
});

export const linearSearch: ArraySearch = {
  pseudocode: lin.code,
  id: 'linear', name: 'Linear search', kind: 'array', cost: 'O(n)',
  purpose: 'Checks every element from the left until it finds the target. Works on unsorted data too.',
  answers: 'the first index holding the target',
  run(ctx) {
    const { L } = lin;
    ctx.line(L.probe);
    for (let i = 0; i < ctx.n; i++) if (ctx.probe(i) === 0) { ctx.answer(i, true); return; }
    ctx.line(L.answer);
    ctx.answer(-1, false);
  },
};

export const binarySearch: ArraySearch = {
  pseudocode: bin.code,
  id: 'binary', name: 'Binary search', kind: 'array', cost: 'O(log n)',
  purpose: 'Halves the range on every comparison. Stops at the first equal element it happens to land on.',
  answers: 'an index holding the target (not necessarily the first)',
  run(ctx) {
    const { L } = bin;
    let lo = 0, hi = ctx.n; // [lo, hi)
    ctx.line(L.range);
    ctx.range(lo, hi);
    while (lo < hi) {
      const mid = lo + ((hi - lo) >> 1); // no overflow, unlike (lo + hi) / 2
      ctx.line(L.probe);
      const c = ctx.probe(mid);
      if (c === 0) { ctx.line(L.answer); ctx.answer(mid, true); return; }
      if (c < 0) lo = mid + 1; else hi = mid;
      ctx.line(L.narrow);
      ctx.range(lo, hi);
    }
    ctx.line(L.missing);
    ctx.answer(-1, false);
  },
};

export const lowerBound: ArraySearch = {
  pseudocode: lower.code,
  id: 'lower-bound', name: 'Lower bound (first ≥ x)', kind: 'array', cost: 'O(log n)',
  purpose: 'Finds the first position whose value is at least the target: where it is, or where it would be inserted. Never stops early.',
  answers: 'the first index with value ≥ target (n if none)',
  run(ctx) {
    const { L } = lower;
    let lo = 0, hi = ctx.n;
    ctx.line(L.range);
    ctx.range(lo, hi);
    while (lo < hi) {
      const mid = lo + ((hi - lo) >> 1);
      ctx.line(L.probe);
      if (ctx.probe(mid) < 0) lo = mid + 1; else hi = mid;
      ctx.line(L.narrow);
      ctx.range(lo, hi);
    }
    ctx.line(L.answer);
    ctx.answer(lo, lo < ctx.n && ctx.value(lo) === ctx.target);
  },
};

export const upperBound: ArraySearch = {
  pseudocode: upper.code,
  id: 'upper-bound', name: 'Upper bound (first > x)', kind: 'array', cost: 'O(log n)',
  purpose: 'Finds the first position whose value is greater than the target. Upper bound minus lower bound counts the copies of the target.',
  answers: 'the first index with value > target (n if none)',
  run(ctx) {
    const { L } = upper;
    let lo = 0, hi = ctx.n;
    ctx.line(L.range);
    ctx.range(lo, hi);
    while (lo < hi) {
      const mid = lo + ((hi - lo) >> 1);
      ctx.line(L.probe);
      if (ctx.probe(mid) <= 0) lo = mid + 1; else hi = mid;
      ctx.line(L.narrow);
      ctx.range(lo, hi);
    }
    ctx.line(L.answer);
    ctx.answer(lo, lo > 0 && ctx.value(lo - 1) === ctx.target);
  },
};
