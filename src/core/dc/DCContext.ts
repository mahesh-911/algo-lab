import type { Recorder } from '../engine/EventTape';
import {
  C_ACTIVE, C_DONE, CSTATE, DEV, M_ADDS, M_BEST_D, M_BEST_I, M_BEST_J, M_CMP_I, M_CMP_J, M_CURRENT, M_DELTA, M_DEPTH, M_DISTS,
  M_HI, M_LO, M_MULS, M_SPLIT, META, P_CMP, P_OUT, P_RANGE, P_STRIP, PMARK, type CallInfo,
} from './types';

/**
 * Recursion bookkeeping plus the counted operations. Calls are recorded as a tree (`calls`), the same
 * on every run of the same input, so a dry run can size the state before the traced run.
 */
export interface DCCtx {
  /** The pseudocode line the next steps come from. */
  line(n: number): void;
  readonly calls: CallInfo[];
  /** Start a call; returns its id. */
  enter(size: number, label: string, role: string, extra?: Partial<CallInfo>): number;
  leave(id: number, result: string, extra?: Partial<CallInfo>): void;
  /** Multiplications done directly in a base case. */
  base(id: number, muls: number): void;
  /** Additions while preparing subproblems (Karatsuba's x₁ + x₀, Strassen's S₁…S₁₀). */
  sums(id: number, adds: number): void;
  /** Additions while combining sub-results. */
  combine(id: number, adds: number): void;
  // closest pair
  range(id: number, lo: number, hi: number, order: readonly number[]): void;
  split(id: number, x: number): void;
  strip(id: number, members: readonly number[], delta: number): void;
  dist(i: number, j: number, d: number): void;
  best(i: number, j: number, d: number): void;
}

export function createDCCtx(rec: Recorder): DCCtx {
  const s = rec.state, calls: CallInfo[] = [], stack: number[] = [];
  let muls = 0, adds = 0, dists = 0, marked: number[] = [], cmpI = -1, cmpJ = -1;
  const meta = (k: number, v: number) => { if (s[META][k] !== v) rec.write(META, k, v); };
  const mark = (p: number, v: number) => { if (s[PMARK][p] !== v) rec.write(PMARK, p, v); };
  const unmarkCompare = () => {
    for (const p of [cmpI, cmpJ]) if (p >= 0 && s[PMARK][p] === P_CMP) mark(p, P_STRIP);
    cmpI = cmpJ = -1;
  };
  return {
    line: (n) => rec.line(n),
    calls,
    enter(size, label, role, extra) {
      const id = calls.length, parent = stack.length ? stack[stack.length - 1] : -1;
      calls.push({ parent, depth: stack.length, size, label, role, result: '', ...extra });
      stack.push(id);
      rec.event(DEV.enter, id, parent, stack.length - 1);
      rec.write(CSTATE, id, C_ACTIVE);
      meta(M_CURRENT, id);
      meta(M_DEPTH, Math.max(s[META][M_DEPTH], stack.length - 1));
      return id;
    },
    leave(id, result, extra) {
      Object.assign(calls[id], { result, ...extra });
      stack.pop();
      rec.event(DEV.leave, id);
      rec.write(CSTATE, id, C_DONE);
      meta(M_CURRENT, stack.length ? stack[stack.length - 1] : -1);
    },
    base(id, k) { muls += k; rec.event(DEV.base, id, 0, 0, k); meta(M_MULS, muls); },
    sums(id, k) { adds += k; rec.event(DEV.sums, id, 0, 0, k); meta(M_ADDS, adds); },
    combine(id, k) { adds += k; rec.event(DEV.combine, id, 0, 0, k); meta(M_ADDS, adds); },
    range(id, lo, hi, order) {
      // marks: only the points of this call are in play
      unmarkCompare();
      for (const p of marked) mark(p, P_OUT);
      marked = order.slice(lo, hi) as number[];
      for (const p of marked) mark(p, P_RANGE);
      meta(M_LO, lo); meta(M_HI, hi); meta(M_SPLIT, -1); meta(M_DELTA, -1);
      void id;
    },
    split(id, x) { rec.event(DEV.split, id, 0, 0, x); meta(M_SPLIT, x); },
    strip(id, members, delta) {
      rec.event(DEV.strip, id, members.length, 0, delta);
      unmarkCompare();
      for (const p of members) mark(p, P_STRIP);
      meta(M_DELTA, delta);
    },
    dist(i, j, d) {
      dists++;
      rec.event(DEV.dist, i, j, 0, d);
      unmarkCompare();
      cmpI = i; cmpJ = j;
      if (s[PMARK][i] !== P_OUT) mark(i, P_CMP);
      if (s[PMARK][j] !== P_OUT) mark(j, P_CMP);
      meta(M_DISTS, dists); meta(M_CMP_I, i); meta(M_CMP_J, j);
    },
    best(i, j, d) { rec.event(DEV.best, i, j, 0, d); meta(M_BEST_I, i); meta(M_BEST_J, j); meta(M_BEST_D, d); },
  };
}

