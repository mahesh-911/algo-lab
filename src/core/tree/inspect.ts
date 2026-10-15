import { BCHILD, BCOUNT, BKEY, BLEAF, HEIGHT, KEY, LEFT, M_ROOT, M_T, META, RIGHT } from './types';

type St = readonly Float64Array[];

// ---------- binary ----------

/** In-order keys, or throws if the structure isn't a tree (cycles, shared nodes). */
export function binaryInOrder(st: St): number[] {
  const out: number[] = [], seen = new Set<number>(), stack: number[] = [];
  let n = st[META][M_ROOT];
  while (n >= 0 || stack.length) {
    while (n >= 0) {
      if (seen.has(n)) throw new Error(`node ${n} reached twice`);
      if (Number.isNaN(st[KEY][n])) throw new Error(`node ${n} is linked but empty`);
      seen.add(n); stack.push(n); n = st[LEFT][n];
    }
    n = stack.pop()!;
    out.push(st[KEY][n]);
    n = st[RIGHT][n];
  }
  return out;
}

export function binaryHeight(st: St): number {
  let best = 0;
  const stack: [number, number][] = [];
  if (st[META][M_ROOT] >= 0) stack.push([st[META][M_ROOT], 1]);
  while (stack.length) {
    const [n, d] = stack.pop()!;
    if (d > best) best = d;
    if (st[LEFT][n] >= 0) stack.push([st[LEFT][n], d + 1]);
    if (st[RIGHT][n] >= 0) stack.push([st[RIGHT][n], d + 1]);
  }
  return best;
}

/** AVL check: stored heights are right and every balance factor is in {−1, 0, 1}. Returns a problem or null. */
export function avlProblem(st: St): string | null {
  const check = (n: number): number => {
    if (n < 0) return 0;
    const l = check(st[LEFT][n]), r = check(st[RIGHT][n]);
    if (l < 0 || r < 0) return -1;
    const h = 1 + Math.max(l, r);
    if (st[HEIGHT][n] !== h) { problem = `height of ${st[KEY][n]} is ${st[HEIGHT][n]}, should be ${h}`; return -1; }
    if (Math.abs(l - r) > 1) { problem = `${st[KEY][n]} is out of balance (${l - r})`; return -1; }
    return h;
  };
  let problem: string | null = null;
  check(st[META][M_ROOT]);
  return problem;
}

// ---------- B-tree ----------

export interface BTreeShape { keys: number[]; height: number; nodes: number }

/** Walks the B-tree; throws on structural damage. `strict` also checks fill limits and leaf depth. */
export function btreeWalk(st: St, strict: boolean): BTreeShape {
  const t = st[META][M_T], K = 2 * t - 1, C = 2 * t;
  const root = st[META][M_ROOT];
  const keys: number[] = [];
  let leafDepth = -1, height = 0, nodes = 0;
  const seen = new Set<number>();
  const walk = (x: number, depth: number, lo: number, hi: number) => {
    if (seen.has(x)) throw new Error(`node ${x} reached twice`);
    seen.add(x); nodes++;
    const n = st[BCOUNT][x], leaf = st[BLEAF][x] === 1;
    height = Math.max(height, depth);
    if (n > K) throw new Error(`node ${x} has ${n} keys (max ${K})`);
    if (strict && x !== root && n < t - 1) throw new Error(`node ${x} has ${n} keys (min ${t - 1})`);
    for (let i = 0; i < n; i++) {
      const k = st[BKEY][x * K + i];
      if (Number.isNaN(k)) throw new Error(`node ${x} key ${i} is empty`);
      // Mid-operation a key may briefly appear twice (copied up from a predecessor/successor before
      // that one is deleted), so non-strict checks allow equality at the bounds.
      if (strict ? !(k > lo && k < hi) : !(k >= lo && k <= hi)) throw new Error(`key ${k} in node ${x} is outside (${lo}, ${hi})`);
      if (i > 0 && !(st[BKEY][x * K + i - 1] < k)) throw new Error(`keys of node ${x} are not increasing`);
    }
    if (leaf) {
      if (strict && leafDepth >= 0 && leafDepth !== depth) throw new Error(`leaves at depths ${leafDepth} and ${depth}`);
      leafDepth = depth;
      for (let i = 0; i < n; i++) keys.push(st[BKEY][x * K + i]);
      return;
    }
    for (let i = 0; i <= n; i++) {
      const c = st[BCHILD][x * C + i];
      if (c < 0) throw new Error(`internal node ${x} is missing child ${i}`);
      walk(c, depth + 1, i === 0 ? lo : st[BKEY][x * K + i - 1], i === n ? hi : st[BKEY][x * K + i]);
      if (i < n) keys.push(st[BKEY][x * K + i]);
    }
  };
  if (root >= 0) walk(root, 1, -Infinity, Infinity);
  return { keys, height: keys.length === 0 ? 0 : height, nodes };
}
