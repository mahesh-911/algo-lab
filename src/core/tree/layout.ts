import { BCHILD, BCOUNT, BKEY, BLEAF, HEIGHT, KEY, KMARK, LEFT, M_ROOT, M_T, META, NMARK, RIGHT } from './types';

type St = readonly Float64Array[];

/** Positions in abstract units: x in "slots" from the left, depth in levels. */
export interface BinaryLayoutNode { id: number; rank: number; depth: number; key: number; mark: number; balance: number }
export interface BinaryLayout { nodes: BinaryLayoutNode[]; edges: [number, number][]; count: number; levels: number }

export function binaryLayout(st: St): BinaryLayout {
  const nodes: BinaryLayoutNode[] = [], edges: [number, number][] = [];
  const h = (n: number) => (n < 0 ? 0 : st[HEIGHT][n]);
  let rank = 0, levels = 0;
  const stack: [number, number][] = [];
  let n = st[META][M_ROOT], d = 0;
  const seen = new Set<number>();
  while ((n >= 0 || stack.length) && nodes.length <= st[KEY].length) {
    while (n >= 0 && !seen.has(n)) { seen.add(n); stack.push([n, d]); const l = st[LEFT][n]; if (l >= 0) edges.push([n, l]); n = l; d++; }
    const top = stack.pop();
    if (!top) break;
    [n, d] = top;
    levels = Math.max(levels, d + 1);
    nodes.push({ id: n, rank: rank++, depth: d, key: st[KEY][n], mark: st[NMARK][n], balance: h(st[LEFT][n]) - h(st[RIGHT][n]) });
    const r = st[RIGHT][n];
    if (r >= 0) edges.push([n, r]);
    n = r; d++;
  }
  return { nodes, edges, count: rank, levels };
}

export interface BTreeLayoutNode { id: number; left: number; width: number; depth: number; keys: number[]; keyMarks: number[]; mark: number }
export interface BTreeLayout { nodes: BTreeLayoutNode[]; edges: { from: number; slot: number; to: number }[]; units: number; levels: number; t: number }

/** Each node is as wide as its key count; a subtree is as wide as max(node, children + gaps); parents centre over children. */
export function btreeLayout(st: St): BTreeLayout {
  const t = st[META][M_T], K = 2 * t - 1, C = 2 * t, GAP = 1;
  const root = st[META][M_ROOT];
  const nodes: BTreeLayoutNode[] = [], edges: BTreeLayout['edges'] = [];
  if (root < 0 || !(t > 0)) return { nodes, edges, units: 0, levels: 0, t };
  const kids = (x: number) => (st[BLEAF][x] === 1 ? [] : Array.from({ length: st[BCOUNT][x] + 1 }, (_, i) => st[BCHILD][x * C + i]).filter((c) => c >= 0));
  const own = (x: number) => Math.max(1, st[BCOUNT][x]);
  const span = new Map<number, number>();
  const measure = (x: number, guard: number): number => {
    if (guard > 64) return own(x);
    const ks = kids(x);
    const childSpan = ks.reduce((s, c) => s + measure(c, guard + 1), 0) + Math.max(0, ks.length - 1) * GAP;
    const w = Math.max(own(x), childSpan);
    span.set(x, w);
    return w;
  };
  let levels = 0;
  const place = (x: number, left: number, depth: number) => {
    const w = span.get(x) ?? own(x), n = st[BCOUNT][x];
    levels = Math.max(levels, depth + 1);
    nodes.push({
      id: x, left: left + (w - own(x)) / 2, width: own(x), depth,
      keys: Array.from({ length: n }, (_, i) => st[BKEY][x * K + i]),
      keyMarks: Array.from({ length: n }, (_, i) => st[KMARK][x * K + i]),
      mark: st[NMARK][x],
    });
    const ks = kids(x);
    const childSpan = ks.reduce((s, c) => s + (span.get(c) ?? 1), 0) + Math.max(0, ks.length - 1) * GAP;
    let cursor = left + (w - childSpan) / 2;
    ks.forEach((c, i) => { edges.push({ from: x, slot: i, to: c }); place(c, cursor, depth + 1); cursor += (span.get(c) ?? 1) + GAP; });
  };
  const units = measure(root, 0);
  place(root, 0, 0);
  return { nodes, edges, units, levels, t };
}
