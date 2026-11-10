import { PARENT, RANK } from './types';

type St = readonly Float64Array[];

/** Root of x by following pointers; throws on a cycle. */
export function rootOf(st: St, x: number): number {
  let r = x, hops = 0;
  while (st[PARENT][r] >= 0) { r = st[PARENT][r]; if (++hops > st[PARENT].length) throw new Error(`cycle through ${x}`); }
  return r;
}

export function depthOf(st: St, x: number): number {
  let d = 0, r = x;
  while (st[PARENT][r] >= 0) { r = st[PARENT][r]; d++; }
  return d;
}

/** Number of sets and the tallest tree (edges from deepest node to its root). */
export function forestShape(st: St): { sets: number; height: number } {
  const n = st[PARENT].length;
  let sets = 0, height = 0;
  for (let x = 0; x < n; x++) { if (st[PARENT][x] < 0) sets++; height = Math.max(height, depthOf(st, x)); }
  return { sets, height };
}

/** Union by rank keeps rank[parent] > rank[child]; returns a problem or null. */
export function rankProblem(st: St): string | null {
  for (let x = 0; x < st[PARENT].length; x++) {
    const p = st[PARENT][x];
    if (p >= 0 && !(st[RANK][p] > st[RANK][x])) return `rank of ${p} (${st[RANK][p]}) is not above its child ${x} (${st[RANK][x]})`;
  }
  return null;
}
