import type { GraphCtx } from '../core/graph/GraphContext';
import type { Graph } from '../core/graph/types';
import type { Pseudocode } from '../pseudocode/pseudo';

export interface GraphNeeds {
  direction: 'any' | 'directed' | 'undirected';
  weights: 'ignored' | 'nonnegative' | 'any';
}

export interface GraphAlgorithm {
  id: string;
  name: string;
  /** One line on what it computes. */
  purpose: string;
  needs: GraphNeeds;
  usesStart: boolean;
  /** Which metric counters mean something for this algorithm (indices into COUNTERS.names). */
  counters: number[];
  complexity: { time: string; space: string };
  /** Pure: touches the graph only through ctx. */
  run(ctx: GraphCtx, start: number): void;
  /** Shown beside the visualization; `run` marks which line each step comes from. */
  pseudocode: Pseudocode;
  /** Human-readable result lines from the final state. */
  summarize(g: Graph, state: readonly Float64Array[]): string[];
}

/** Returns a reason the algorithm can't run on this graph, or null. */
export function incompatibility(algo: GraphAlgorithm, g: Graph): string | null {
  const { direction, weights } = algo.needs;
  if (direction === 'directed' && !g.directed) return `${algo.name} needs a directed graph. Try the "DAG" input type.`;
  if (direction === 'undirected' && g.directed) return `${algo.name} needs an undirected graph. Pick an undirected input type.`;
  if (weights === 'nonnegative' && g.weighted) {
    const bad = g.edges.find((e) => e.w < 0);
    if (bad) return `${algo.name} needs non-negative weights, but ${g.labels[bad.u]}–${g.labels[bad.v]} has weight ${bad.w}.`;
  }
  if (g.labels.length === 0) return 'The graph has no nodes.';
  return null;
}
