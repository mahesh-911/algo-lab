import { pseudo } from '../../pseudocode/pseudo';
import type { DCAlgorithm } from '../dcTypes';

const { code, L } = pseudo({
  _sort: 'sort the points by x   // once, before recursing',
  _fn: 'function closest(P)   // P sorted by x',
  enter: '  start a call on these points',
  base: '  if |P| ≤ 3: check every pair',
  split: '  split at the middle x into a left and a right half',
  _rec: '  δ ← min(closest(left), closest(right))',
  strip: '  strip ← points within δ of the dividing line, sorted by y',
  scan: '  for each point in the strip: check the next points while their y is within δ (at most 7)',
  best: '    a closer pair: δ ← its distance',
  leave: '  return δ and its pair',
});

/** Classic O(n log n) closest pair: recurse on x-halves, merge by y, check a strip of width 2δ. */
export const closestPair: DCAlgorithm<'points'> = {
  id: 'closest-pair', name: 'Closest pair of points', kind: 'points',
  purpose: 'Finds the two nearest points without checking every pair: solve each half, then only check points near the dividing line.',
  recurrence: ['T(n) = 2·T(n/2) + O(n)', 'Master theorem: O(n log n)', 'Brute force: n(n−1)/2 distances'],
  complexity: { time: 'O(n log n)', naive: 'O(n²)', space: 'O(n)' },
  pseudocode: code,
  run(ctx, { xs, ys }) {
    const n = xs.length;
    const order = [...xs.keys()].sort((i, j) => xs[i] - xs[j] || ys[i] - ys[j]);
    let best = { i: -1, j: -1, d: Infinity };
    /** Measure one pair from pseudocode line `at`; a closer pair is recorded from the "best" line. */
    const check = (i: number, j: number, at: number) => {
      ctx.line(at);
      const d = Math.hypot(xs[i] - xs[j], ys[i] - ys[j]);
      ctx.dist(i, j, d);
      if (d < best.d) { best = { i: Math.min(i, j), j: Math.max(i, j), d }; ctx.line(L.best); ctx.best(best.i, best.j, d); }
    };
    /** Returns the indices of order[lo..hi) sorted by y (merge-sort style), updating `best`. */
    const solve = (lo: number, hi: number, role: string): number[] => {
      ctx.line(L.enter);
      const id = ctx.enter(hi - lo, `${hi - lo} points`, role, { range: [lo, hi] });
      ctx.range(id, lo, hi, order);
      let byY: number[], stripSize = -1;
      if (hi - lo <= 3) {
        for (let a = lo; a < hi; a++) for (let b = a + 1; b < hi; b++) check(order[a], order[b], L.base);
        byY = order.slice(lo, hi).sort((i, j) => ys[i] - ys[j]);
      } else {
        const mid = (lo + hi) >> 1, midX = xs[order[mid]];
        ctx.line(L.split);
        ctx.split(id, midX);
        const left = solve(lo, mid, 'left half'), right = solve(mid, hi, 'right half');
        ctx.range(id, lo, hi, order);
        ctx.split(id, midX);
        byY = [];
        for (let i = 0, j = 0; i < left.length || j < right.length;) byY.push(j >= right.length || (i < left.length && ys[left[i]] <= ys[right[j]]) ? left[i++] : right[j++]);
        const delta = best.d;
        const strip = byY.filter((p) => Math.abs(xs[p] - midX) < delta);
        ctx.line(L.strip);
        ctx.strip(id, strip, delta);
        stripSize = strip.length;
        for (let a = 0; a < strip.length; a++) {
          for (let b = a + 1; b < strip.length && ys[strip[b]] - ys[strip[a]] < best.d; b++) check(strip[a], strip[b], L.scan);
        }
      }
      ctx.line(L.leave);
      ctx.leave(id, best.d === Infinity ? '—' : best.d.toFixed(2), { detail: stripSize >= 0 ? [`${stripSize} of ${hi - lo} points were within δ of the line`] : ['small enough to check every pair'] });
      return byY;
    };
    if (n >= 2) solve(0, n, 'all points');
    return best.i < 0 ? '' : `${best.i},${best.j},${best.d}`;
  },
};

export function bruteForceClosest(xs: readonly number[], ys: readonly number[]) {
  let best = { i: -1, j: -1, d: Infinity };
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) {
    const d = Math.hypot(xs[i] - xs[j], ys[i] - ys[j]);
    if (d < best.d) best = { i, j, d };
  }
  return best;
}
