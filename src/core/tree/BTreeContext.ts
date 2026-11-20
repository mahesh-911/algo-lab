import type { Recorder } from '../engine/EventTape';
import {
  BCHILD, BCOUNT, BKEY, BLEAF, KMARK, M_OP, M_RESULT, M_ROOT, M_T, META, N_CHANGED, N_CURRENT, N_FOUND, N_NEW, N_NONE, N_PATH, NMARK, TEV,
} from './types';

/**
 * B-tree primitives (CLRS, minimum degree t: every node except the root holds t−1 … 2t−1 keys).
 * Every structural operation — split, merge, borrow, root changes — is ONE event that moves all
 * keys and children it touches, so each replay frame shows a well-formed tree.
 */
export interface BTreeCtx {
  /** The pseudocode line the next steps come from. */
  line(n: number): void;
  readonly t: number;
  root(): number;
  n(x: number): number;
  key(x: number, i: number): number;
  child(x: number, i: number): number;
  leaf(x: number): boolean;

  opStart(index: number, type: number, key: number): void;
  opEnd(index: number, ok: boolean): void;
  /** Read node x (one "disk read"). */
  visit(x: number): void;
  /** Compare k with key i of x; returns k − key. */
  compare(x: number, i: number, k: number): number;
  /** Start with an empty leaf as the root. */
  init(): void;
  /** Root is full: make a new empty root above it (call splitChild(root, 0) next). */
  growRoot(): number;
  /** Split the full child i of x around its median, which moves up into x. Returns the new right node. */
  splitChild(x: number, i: number): number;
  insertKey(x: number, i: number, k: number): void;
  removeKey(x: number, i: number): void;
  setKey(x: number, i: number, k: number): void;
  /** Merge child i, key i and child i+1 of x into child i. */
  merge(x: number, i: number): void;
  borrowFromLeft(x: number, i: number): void;
  borrowFromRight(x: number, i: number): void;
  /** Root has no keys but one child: that child becomes the root. */
  shrinkRoot(): void;
  found(x: number, i: number): void;
  notFound(): void;
  duplicate(x: number): void;
}

export function createBTreeCtx(rec: Recorder, t: number): BTreeCtx {
  const s = rec.state;
  const K = 2 * t - 1, C = 2 * t;
  let next = 0, current = -1, keyMarked = -1;
  const marked = new Set<number>();

  const n = (x: number) => s[BCOUNT][x];
  const key = (x: number, i: number) => s[BKEY][x * K + i];
  const child = (x: number, i: number) => s[BCHILD][x * C + i];
  const setKeyRaw = (x: number, i: number, v: number) => { if (!Object.is(key(x, i), v)) rec.write(BKEY, x * K + i, v); };
  const setChildRaw = (x: number, i: number, v: number) => { if (child(x, i) !== v) rec.write(BCHILD, x * C + i, v); };
  const setCount = (x: number, v: number) => { if (n(x) !== v) rec.write(BCOUNT, x, v); };
  const mark = (x: number, m: number) => { if (s[NMARK][x] !== m) rec.write(NMARK, x, m); if (m !== N_NONE) marked.add(x); };
  const markKey = (x: number, i: number) => {
    if (keyMarked >= 0) rec.write(KMARK, keyMarked, 0);
    keyMarked = x < 0 ? -1 : x * K + i;
    if (keyMarked >= 0) rec.write(KMARK, keyMarked, 1);
  };
  const makeCurrent = (x: number) => {
    if (current >= 0 && current !== x && s[NMARK][current] === N_CURRENT) mark(current, N_PATH);
    mark(x, N_CURRENT);
    current = x;
  };
  const alloc = (isLeaf: boolean) => { const x = next++; rec.write(BLEAF, x, isLeaf ? 1 : 0); mark(x, N_NEW); return x; };
  const free = (x: number) => {
    for (let i = 0; i < n(x); i++) setKeyRaw(x, i, NaN);
    for (let i = 0; i <= n(x); i++) setChildRaw(x, i, -1);
    setCount(x, 0);
    mark(x, N_NONE);
    if (current === x) current = -1;
  };
  /** Shift keys [from, n) of x one place right (or left with dir −1). */
  const shiftKeys = (x: number, from: number, dir: 1 | -1) => {
    const cnt = n(x);
    if (dir === 1) for (let i = cnt; i > from; i--) setKeyRaw(x, i, key(x, i - 1));
    else { for (let i = from; i < cnt - 1; i++) setKeyRaw(x, i, key(x, i + 1)); setKeyRaw(x, cnt - 1, NaN); }
  };
  const shiftChildren = (x: number, from: number, dir: 1 | -1) => {
    const cnt = n(x) + 1;
    if (dir === 1) for (let i = cnt; i > from; i--) setChildRaw(x, i, child(x, i - 1));
    else { for (let i = from; i < cnt - 1; i++) setChildRaw(x, i, child(x, i + 1)); setChildRaw(x, cnt - 1, -1); }
  };

  return {
    line: (n: number) => rec.line(n),
    t,
    root: () => s[META][M_ROOT],
    n, key, child,
    leaf: (x) => s[BLEAF][x] === 1,

    opStart(index, type, k) {
      rec.event(TEV.opStart, index, type, 0, k);
      for (const x of marked) if (s[NMARK][x] !== N_NONE) rec.write(NMARK, x, N_NONE);
      marked.clear();
      markKey(-1, 0);
      current = -1;
      rec.write(META, M_OP, index);
      rec.write(META, M_RESULT, -1);
    },
    opEnd(index, ok) { rec.event(TEV.opEnd, index, ok ? 1 : 0); rec.write(META, M_RESULT, ok ? 1 : 0); },
    visit(x) { rec.event(TEV.visit, x); makeCurrent(x); },
    compare(x, i, k) {
      const c = k - key(x, i);
      rec.event(TEV.bcompare, x, i, Math.sign(c) + 1, k);
      markKey(x, i);
      return c;
    },
    init() {
      rec.event(TEV.newRoot, 0);
      rec.write(META, M_T, t);
      const r = alloc(true);
      rec.write(META, M_ROOT, r);
      mark(r, N_NONE);
    },
    growRoot() {
      const old = s[META][M_ROOT];
      rec.event(TEV.newRoot, next);
      const r = alloc(false);
      setChildRaw(r, 0, old);
      rec.write(META, M_ROOT, r);
      return r;
    },
    splitChild(x, i) {
      const y = child(x, i);
      rec.event(TEV.split, x, i, next);
      const z = alloc(s[BLEAF][y] === 1);
      for (let j = 0; j < t - 1; j++) { setKeyRaw(z, j, key(y, j + t)); setKeyRaw(y, j + t, NaN); }
      if (s[BLEAF][y] !== 1) for (let j = 0; j < t; j++) { setChildRaw(z, j, child(y, j + t)); setChildRaw(y, j + t, -1); }
      setCount(z, t - 1);
      const median = key(y, t - 1);
      setKeyRaw(y, t - 1, NaN);
      setCount(y, t - 1);
      shiftChildren(x, i + 1, 1);
      setChildRaw(x, i + 1, z);
      shiftKeys(x, i, 1);
      setKeyRaw(x, i, median);
      setCount(x, n(x) + 1);
      mark(x, N_CHANGED); mark(y, N_CHANGED);
      markKey(x, i);
      return z;
    },
    insertKey(x, i, k) {
      rec.event(TEV.insertKey, x, i, 0, k);
      shiftKeys(x, i, 1);
      setKeyRaw(x, i, k);
      setCount(x, n(x) + 1);
      mark(x, N_CHANGED);
      markKey(x, i);
    },
    removeKey(x, i) {
      rec.event(TEV.removeKey, x, i, 0, key(x, i));
      markKey(-1, 0);
      shiftKeys(x, i, -1);
      setCount(x, n(x) - 1);
      mark(x, N_CHANGED);
    },
    setKey(x, i, k) { rec.event(TEV.setKey, x, i, 0, k); setKeyRaw(x, i, k); mark(x, N_CHANGED); markKey(x, i); },
    merge(x, i) {
      const y = child(x, i), z = child(x, i + 1);
      rec.event(TEV.merge, x, i, z);
      markKey(-1, 0);
      const base = n(y);
      setKeyRaw(y, base, key(x, i));
      for (let j = 0; j < n(z); j++) setKeyRaw(y, base + 1 + j, key(z, j));
      if (s[BLEAF][y] !== 1) for (let j = 0; j <= n(z); j++) setChildRaw(y, base + 1 + j, child(z, j));
      setCount(y, base + 1 + n(z));
      shiftKeys(x, i, -1);
      shiftChildren(x, i + 1, -1);
      setCount(x, n(x) - 1);
      free(z);
      mark(x, N_CHANGED); mark(y, N_CHANGED);
    },
    borrowFromLeft(x, i) {
      const c = child(x, i), l = child(x, i - 1);
      rec.event(TEV.borrow, x, i, 0);
      shiftKeys(c, 0, 1);
      if (s[BLEAF][c] !== 1) shiftChildren(c, 0, 1);
      setKeyRaw(c, 0, key(x, i - 1));
      if (s[BLEAF][c] !== 1) { setChildRaw(c, 0, child(l, n(l))); setChildRaw(l, n(l), -1); }
      setCount(c, n(c) + 1);
      setKeyRaw(x, i - 1, key(l, n(l) - 1));
      setKeyRaw(l, n(l) - 1, NaN);
      setCount(l, n(l) - 1);
      mark(x, N_CHANGED); mark(c, N_CHANGED); mark(l, N_CHANGED);
      markKey(x, i - 1);
    },
    borrowFromRight(x, i) {
      const c = child(x, i), r = child(x, i + 1);
      rec.event(TEV.borrow, x, i, 1);
      setKeyRaw(c, n(c), key(x, i));
      if (s[BLEAF][c] !== 1) setChildRaw(c, n(c) + 1, child(r, 0));
      setCount(c, n(c) + 1);
      setKeyRaw(x, i, key(r, 0));
      shiftKeys(r, 0, -1);
      if (s[BLEAF][r] !== 1) shiftChildren(r, 0, -1);
      setCount(r, n(r) - 1);
      mark(x, N_CHANGED); mark(c, N_CHANGED); mark(r, N_CHANGED);
      markKey(x, i);
    },
    shrinkRoot() {
      const old = s[META][M_ROOT], nr = child(old, 0);
      rec.event(TEV.shrinkRoot, nr);
      rec.write(META, M_ROOT, nr);
      free(old);
    },
    found(x, i) { rec.event(TEV.found, x, i); mark(x, N_FOUND); markKey(x, i); },
    notFound() { rec.event(TEV.notFound); markKey(-1, 0); },
    duplicate(x) { rec.event(TEV.duplicate, x); },
  };
}
