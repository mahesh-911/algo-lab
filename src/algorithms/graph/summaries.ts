import { DIST, E_TREE, EDGE_STATE, ORDER, PARENT, type Graph } from '../../core/graph/types';

export const fmtNum = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(2));

export function reached(g: Graph, state: readonly Float64Array[]): number {
  let r = 0;
  for (let u = 0; u < g.labels.length; u++) if (Number.isFinite(state[DIST][u]) || state[PARENT][u] >= 0) r++;
  return r;
}

export function orderLabels(g: Graph, state: readonly Float64Array[], max = 40): string {
  const n = Math.max(0, state[ORDER][0]);
  const ids = Array.from(state[ORDER].subarray(1, 1 + Math.min(n, max)));
  return ids.map((u) => g.labels[u]).join(' → ') + (n > max ? ` … (+${n - max})` : '');
}

export function farthest(state: readonly Float64Array[]): { node: number; d: number } | null {
  let best: { node: number; d: number } | null = null;
  state[DIST].forEach((d, u) => { if (Number.isFinite(d) && (!best || d > best.d)) best = { node: u, d }; });
  return best;
}

export function treeWeight(g: Graph, state: readonly Float64Array[]): { edges: number; weight: number } {
  let edges = 0, weight = 0;
  state[EDGE_STATE].forEach((s, e) => { if (s === E_TREE) { edges++; weight += g.edges[e].w; } });
  return { edges, weight };
}
