import type { Recorder } from '../engine/EventTape';
import {
  adjacency, CURRENT, DIST, DONE, E_REJECTED, E_SEEN, E_TREE, EDGE_STATE, EV, FRONTIER, NODE_STATE, ORDER, PARENT,
  type Edge, type Graph,
} from './types';

/**
 * The only way a graph algorithm touches its data. Every mutation records an event plus the
 * exact state writes, so what you see is what the algorithm actually did.
 * Reads (dist, state, degree) are free; examining an edge is an event.
 */
export interface GraphCtx {
  /** The pseudocode line the next steps come from. */
  line(n: number): void;
  readonly n: number;
  readonly directed: boolean;
  readonly weighted: boolean;
  degree(u: number): number;
  /** k-th edge leaving u. Records an "examine" event. */
  edge(u: number, k: number): { v: number; w: number; e: number };
  /** All edges, for edge-centric algorithms (Kruskal). Reading is free; use examineEdge to record. */
  edgeList(): readonly Edge[];
  examineEdge(e: number): void;

  state(u: number): number;
  dist(u: number): number;
  parent(u: number): number;
  /** Edge that connects u to its parent, or -1. */
  parentEdge(u: number): number;

  setDist(u: number, d: number): void;
  /** u enters the frontier. With `from`/`e`, u's parent becomes `from` via edge e; with `d`, its distance becomes d. */
  discover(u: number, from?: number, e?: number, d?: number): void;
  visit(u: number): void;
  backtrack(u: number): void;
  finish(u: number): void;
  /**
   * Found a better way to reach `to`: dist[to] = d, parent[to] = from via edge e.
   * With markTree (default), the parent edges always show the current shortest-path tree.
   */
  relax(e: number, from: number, to: number, d: number, markTree?: boolean): void;
  stale(u: number): void;
  treeEdge(e: number): void;
  rejectEdge(e: number): void;
  output(u: number): void;
  cycle(remaining: number): void;
}

export function createGraphCtx(g: Graph, rec: Recorder): GraphCtx {
  const adj = adjacency(g);
  const s = rec.state;
  const parentEdge = new Int32Array(g.labels.length).fill(-1);
  let current = -1;

  const markSeen = (e: number) => { if (s[EDGE_STATE][e] === 0) rec.write(EDGE_STATE, e, E_SEEN); };
  const setParent = (u: number, from: number, e: number, markTree: boolean) => {
    rec.write(PARENT, u, from);
    const old = parentEdge[u];
    if (markTree && old >= 0 && old !== e && s[EDGE_STATE][old] === E_TREE) rec.write(EDGE_STATE, old, E_SEEN);
    parentEdge[u] = e;
    if (markTree && e >= 0) rec.write(EDGE_STATE, e, E_TREE);
  };
  const makeCurrent = (u: number) => {
    if (current >= 0 && current !== u && s[NODE_STATE][current] === CURRENT) rec.write(NODE_STATE, current, DONE);
    rec.write(NODE_STATE, u, CURRENT);
    current = u;
  };

  return {
    line: (n: number) => rec.line(n),
    n: g.labels.length,
    directed: g.directed,
    weighted: g.weighted,
    degree: (u) => adj[u].length,
    edge(u, k) {
      const inc = adj[u][k];
      rec.event(EV.examine, inc.e, u, inc.v);
      markSeen(inc.e);
      return inc;
    },
    edgeList: () => g.edges,
    examineEdge(e) {
      rec.event(EV.examine, e, g.edges[e].u, g.edges[e].v);
      markSeen(e);
    },

    state: (u) => s[NODE_STATE][u],
    dist: (u) => s[DIST][u],
    parent: (u) => s[PARENT][u],
    parentEdge: (u) => parentEdge[u],

    setDist(u, d) { rec.event(EV.setDist, u, 0, 0, d); rec.write(DIST, u, d); },
    discover(u, from = -1, e = -1, d = NaN) {
      rec.event(EV.discover, u, from, e, d);
      rec.write(NODE_STATE, u, FRONTIER);
      if (from >= 0) setParent(u, from, e, true);
      if (!Number.isNaN(d)) rec.write(DIST, u, d);
    },
    visit(u) { rec.event(EV.visit, u); makeCurrent(u); },
    backtrack(u) { rec.event(EV.backtrack, u); makeCurrent(u); },
    finish(u) {
      rec.event(EV.finish, u);
      rec.write(NODE_STATE, u, DONE);
      if (current === u) current = -1;
    },
    relax(e, from, to, d, markTree = true) {
      rec.event(EV.relax, e, to, from, d);
      rec.write(DIST, to, d);
      setParent(to, from, e, markTree);
      markSeen(e);
    },
    stale(u) { rec.event(EV.stale, u); },
    treeEdge(e) { rec.event(EV.tree, e); rec.write(EDGE_STATE, e, E_TREE); },
    rejectEdge(e) { rec.event(EV.reject, e); rec.write(EDGE_STATE, e, E_REJECTED); },
    output(u) {
      const k = Math.max(0, s[ORDER][0]);
      rec.event(EV.output, u, k);
      rec.write(ORDER, k + 1, u);
      rec.write(ORDER, 0, k + 1);
    },
    cycle(remaining) { rec.event(EV.cycle, remaining); },
  };
}
