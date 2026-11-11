import type { ArraySearch } from '../searchTypes';

export const linearSearch: ArraySearch = {
  id: 'linear', name: 'Linear search', kind: 'array', cost: 'O(n)',
  purpose: 'Checks every element from the left until it finds the target. Works on unsorted data too.',
  answers: 'the first index holding the target',
  run(ctx) {
    for (let i = 0; i < ctx.n; i++) if (ctx.probe(i) === 0) { ctx.answer(i, true); return; }
    ctx.answer(-1, false);
  },
};

export const binarySearch: ArraySearch = {
  id: 'binary', name: 'Binary search', kind: 'array', cost: 'O(log n)',
  purpose: 'Halves the range on every comparison. Stops at the first equal element it happens to land on.',
  answers: 'an index holding the target (not necessarily the first)',
  run(ctx) {
    let lo = 0, hi = ctx.n; // [lo, hi)
    ctx.range(lo, hi);
    while (lo < hi) {
      const mid = lo + ((hi - lo) >> 1); // no overflow, unlike (lo + hi) / 2
      const c = ctx.probe(mid);
      if (c === 0) { ctx.answer(mid, true); return; }
      if (c < 0) lo = mid + 1; else hi = mid;
      ctx.range(lo, hi);
    }
    ctx.answer(-1, false);
  },
};

export const lowerBound: ArraySearch = {
  id: 'lower-bound', name: 'Lower bound (first ≥ x)', kind: 'array', cost: 'O(log n)',
  purpose: 'Finds the first position whose value is at least the target: where it is, or where it would be inserted. Never stops early.',
  answers: 'the first index with value ≥ target (n if none)',
  run(ctx) {
    let lo = 0, hi = ctx.n;
    ctx.range(lo, hi);
    while (lo < hi) {
      const mid = lo + ((hi - lo) >> 1);
      if (ctx.probe(mid) < 0) lo = mid + 1; else hi = mid;
      ctx.range(lo, hi);
    }
    ctx.answer(lo, lo < ctx.n && ctx.value(lo) === ctx.target);
  },
};

export const upperBound: ArraySearch = {
  id: 'upper-bound', name: 'Upper bound (first > x)', kind: 'array', cost: 'O(log n)',
  purpose: 'Finds the first position whose value is greater than the target. Upper bound minus lower bound counts the copies of the target.',
  answers: 'the first index with value > target (n if none)',
  run(ctx) {
    let lo = 0, hi = ctx.n;
    ctx.range(lo, hi);
    while (lo < hi) {
      const mid = lo + ((hi - lo) >> 1);
      if (ctx.probe(mid) <= 0) lo = mid + 1; else hi = mid;
      ctx.range(lo, hi);
    }
    ctx.answer(lo, lo > 0 && ctx.value(lo - 1) === ctx.target);
  },
};
