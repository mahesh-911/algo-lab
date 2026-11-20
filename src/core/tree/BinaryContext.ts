import type { Recorder } from '../engine/EventTape';
import { HEIGHT, KEY, LEFT, M_OP, M_RESULT, M_ROOT, META, N_CHANGED, N_CURRENT, N_FOUND, N_NEW, N_NONE, N_PATH, NMARK, RIGHT, TEV } from './types';

export type Side = 0 | 1; // 0 = left child, 1 = right child

/**
 * Binary search tree primitives. Each structural change (create, remove, rotate) is ONE event
 * that also fixes the parent's pointer, so every frame of the replay is a valid tree.
 * `parent = -1` means the root pointer.
 */
export interface BinaryCtx {
  /** The pseudocode line the next steps come from. */
  line(n: number): void;
  root(): number;
  key(n: number): number;
  left(n: number): number;
  right(n: number): number;
  child(n: number, side: Side): number;
  height(n: number): number;
  balance(n: number): number;

  opStart(index: number, type: number, key: number): void;
  opEnd(index: number, ok: boolean): void;
  /** Visit n while looking for k. Returns k − key(n) (negative: go left). */
  step(n: number, k: number): number;
  /** Visit n while walking to a successor. */
  succ(n: number): void;
  create(k: number, parent: number, side: Side): number;
  /** Unlink n; `replacement` (or -1) takes its place under parent. */
  remove(n: number, parent: number, side: Side, replacement: number): void;
  setKey(n: number, k: number): void;
  /** Rotate the subtree rooted at n; returns the new subtree root. */
  rotate(n: number, parent: number, side: Side, dir: 'left' | 'right'): number;
  /** Recompute n's height from its children (records an event only if it changes). */
  fixHeight(n: number): void;
  found(n: number): void;
  notFound(): void;
  duplicate(n: number): void;
}

export function createBinaryCtx(rec: Recorder): BinaryCtx {
  const s = rec.state;
  let next = 0, current = -1;
  const marked = new Set<number>();
  const h = (n: number) => (n < 0 ? 0 : s[HEIGHT][n]);
  const mark = (n: number, m: number) => { if (s[NMARK][n] !== m) rec.write(NMARK, n, m); if (m !== N_NONE) marked.add(n); };
  const setChild = (parent: number, side: Side, child: number) => {
    if (parent < 0) rec.write(META, M_ROOT, child);
    else rec.write(side === 0 ? LEFT : RIGHT, parent, child);
  };
  const makeCurrent = (n: number) => {
    if (current >= 0 && current !== n && s[NMARK][current] === N_CURRENT) mark(current, N_PATH);
    mark(n, N_CURRENT);
    current = n;
  };
  const recompute = (n: number) => { const v = 1 + Math.max(h(s[LEFT][n]), h(s[RIGHT][n])); if (s[HEIGHT][n] !== v) rec.write(HEIGHT, n, v); };

  return {
    line: (n: number) => rec.line(n),
    root: () => s[META][M_ROOT],
    key: (n) => s[KEY][n],
    left: (n) => s[LEFT][n],
    right: (n) => s[RIGHT][n],
    child: (n, side) => (side === 0 ? s[LEFT][n] : s[RIGHT][n]),
    height: h,
    balance: (n) => h(s[LEFT][n]) - h(s[RIGHT][n]),

    opStart(index, type, key) {
      rec.event(TEV.opStart, index, type, 0, key);
      for (const n of marked) if (s[NMARK][n] !== N_NONE) rec.write(NMARK, n, N_NONE);
      marked.clear();
      current = -1;
      rec.write(META, M_OP, index);
      rec.write(META, M_RESULT, -1);
    },
    opEnd(index, ok) { rec.event(TEV.opEnd, index, ok ? 1 : 0); rec.write(META, M_RESULT, ok ? 1 : 0); },
    step(n, k) {
      const c = k - s[KEY][n];
      rec.event(TEV.step, n, Math.sign(c) + 1, 0, k);
      makeCurrent(n);
      return c;
    },
    succ(n) { rec.event(TEV.succ, n); makeCurrent(n); },
    create(k, parent, side) {
      const n = next++;
      rec.event(TEV.create, n, parent, side, k);
      rec.write(KEY, n, k);
      rec.write(HEIGHT, n, 1);
      setChild(parent, side, n);
      mark(n, N_NEW);
      return n;
    },
    remove(n, parent, side, replacement) {
      rec.event(TEV.remove, n, parent, replacement, s[KEY][n]);
      setChild(parent, side, replacement);
      rec.write(KEY, n, NaN);
      rec.write(LEFT, n, -1);
      rec.write(RIGHT, n, -1);
      rec.write(HEIGHT, n, 0);
      mark(n, N_NONE);
      if (current === n) current = -1;
    },
    setKey(n, k) { rec.event(TEV.setKey, n, 0, 0, k); rec.write(KEY, n, k); mark(n, N_CHANGED); },
    rotate(n, parent, side, dir) {
      const up = dir === 'left' ? s[RIGHT][n] : s[LEFT][n];
      rec.event(TEV.rotate, n, dir === 'left' ? 0 : 1, up);
      if (dir === 'left') { rec.write(RIGHT, n, s[LEFT][up]); rec.write(LEFT, up, n); }
      else { rec.write(LEFT, n, s[RIGHT][up]); rec.write(RIGHT, up, n); }
      setChild(parent, side, up);
      recompute(n);
      recompute(up);
      mark(n, N_CHANGED); mark(up, N_CHANGED);
      return up;
    },
    fixHeight(n) {
      const v = 1 + Math.max(h(s[LEFT][n]), h(s[RIGHT][n]));
      if (s[HEIGHT][n] === v) return;
      rec.event(TEV.height, n, 0, 0, v);
      rec.write(HEIGHT, n, v);
    },
    found(n) { rec.event(TEV.found, n); mark(n, N_FOUND); },
    notFound() { rec.event(TEV.notFound); },
    duplicate(n) { rec.event(TEV.duplicate, n); },
  };
}
