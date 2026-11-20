import type { Recorder } from '../engine/EventTape';
import { D_CHANGED, D_CURRENT, D_NONE, D_PATH, D_ROOT, DEV, DM_OP, DM_RESULT, DMARK, DMETA, PARENT, RANK } from './types';

/** Union-find primitives: every pointer change is one event, so each replay frame is a valid forest. */
export interface DSUCtx {
  /** The pseudocode line the next steps come from. */
  line(n: number): void;
  readonly n: number;
  parent(x: number): number;
  rank(x: number): number;
  opStart(index: number, type: number, a: number, b: number): void;
  opEnd(index: number, result: number): void;
  hop(x: number): void;
  root(r: number): void;
  compress(x: number, r: number): void;
  link(child: number, parent: number): void;
  rankUp(r: number): void;
  same(r: number): void;
  answer(sameSet: boolean): void;
}

export function createDSUCtx(rec: Recorder, n: number): DSUCtx {
  const s = rec.state;
  const marked = new Set<number>();
  let current = -1;
  const mark = (x: number, m: number) => { if (s[DMARK][x] !== m) rec.write(DMARK, x, m); if (m !== D_NONE) marked.add(x); };
  const makeCurrent = (x: number) => {
    if (current >= 0 && current !== x && s[DMARK][current] === D_CURRENT) mark(current, D_PATH);
    mark(x, D_CURRENT);
    current = x;
  };
  return {
    line: (n: number) => rec.line(n),
    n,
    parent: (x) => s[PARENT][x],
    rank: (x) => s[RANK][x],
    opStart(index, type, a, b) {
      rec.event(DEV.opStart, index, type, a, b);
      for (const x of marked) if (s[DMARK][x] !== D_NONE) rec.write(DMARK, x, D_NONE);
      marked.clear();
      current = -1;
      rec.write(DMETA, DM_OP, index);
      rec.write(DMETA, DM_RESULT, -1);
    },
    opEnd(index, result) { rec.event(DEV.opEnd, index, result); rec.write(DMETA, DM_RESULT, result); },
    hop(x) { rec.event(DEV.hop, x, s[PARENT][x]); makeCurrent(x); },
    root(r) { rec.event(DEV.root, r); makeCurrent(r); mark(r, D_ROOT); },
    compress(x, r) { rec.event(DEV.compress, x, r); rec.write(PARENT, x, r); mark(x, D_CHANGED); },
    link(child, parent) { rec.event(DEV.link, child, parent); rec.write(PARENT, child, parent); mark(child, D_CHANGED); mark(parent, D_ROOT); },
    rankUp(r) { const v = s[RANK][r] + 1; rec.event(DEV.rankUp, r, 0, 0, v); rec.write(RANK, r, v); },
    same(r) { rec.event(DEV.same, r); },
    answer(sameSet) { rec.event(DEV.answer, 0, sameSet ? 1 : 0); },
  };
}
