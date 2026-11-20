import type { StepTape } from '../core/StepTape';
import { R_ACTIVE, R_DONE, R_UNSEEN, type RNode } from './dc/RecursionTree';

export interface SortRecursion {
  nodes: RNode[];
  /** The step at which each call announced its range. */
  step: Int32Array;
  /** The last step inside each call's subtree: after it, the call is finished. */
  last: Int32Array;
  /** Steps of all calls, ascending, with the call they belong to. */
  byStep: { step: number; node: number }[];
}

/**
 * Merge and quick sort announce each sub-array they work on with a `range` step. Those ranges nest
 * (each call's range lies inside its caller's), so the recursion tree can be rebuilt from them.
 * Merge sort announces a range when it merges (after its children); quick sort when it partitions (before them).
 */
export function sortRecursion(tape: StepTape): SortRecursion {
  const ranges: { lo: number; hi: number; step: number }[] = [];
  for (let k = 0; k < tape.length; k++) {
    const s = tape.get(k);
    if (s.type === 'range') ranges.push({ lo: s.lo, hi: s.hi, step: k });
  }
  ranges.sort((a, b) => a.lo - b.lo || b.hi - a.hi || a.step - b.step); // pre-order: outer ranges before inner ones
  const nodes: RNode[] = [], stack: number[] = [];
  ranges.forEach((r, i) => {
    while (stack.length && !(ranges[stack[stack.length - 1]].lo <= r.lo && r.hi <= ranges[stack[stack.length - 1]].hi)) stack.pop();
    nodes.push({ parent: stack.length ? stack[stack.length - 1] : -1, label: r.hi - r.lo === 1 ? `a[${r.lo}]` : `a[${r.lo}..${r.hi - 1}]` });
    stack.push(i);
  });
  const step = Int32Array.from(ranges, (r) => r.step), last = Int32Array.from(step);
  for (let i = nodes.length - 1; i >= 0; i--) { const p = nodes[i].parent; if (p >= 0) last[p] = Math.max(last[p], last[i]); }
  const byStep = ranges.map((r, node) => ({ step: r.step, node })).sort((a, b) => a.step - b.step);
  return { nodes, step, last, byStep };
}

/** Status of call i once `cursor` steps have run: not started, in progress (descendants still to come), or finished. */
export const sortCallStatus = (t: SortRecursion, i: number, cursor: number) =>
  t.step[i] >= cursor ? R_UNSEEN : t.last[i] >= cursor ? R_ACTIVE : R_DONE;

/** The call whose range was announced most recently. */
export function sortCurrentCall(t: SortRecursion, cursor: number): number {
  let lo = 0, hi = t.byStep.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (t.byStep[mid].step < cursor) lo = mid + 1; else hi = mid; }
  return lo > 0 ? t.byStep[lo - 1].node : -1;
}
