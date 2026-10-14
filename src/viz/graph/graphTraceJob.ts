import { buildEventCheckpoints, type EventCheckpoints } from '../../core/engine/EventTimeline';
import { EventTape, initialState, type EventTapeData } from '../../core/engine/EventTape';
import { generateGraph } from '../../core/graph/generators';
import { getGraphAlgorithm, timeGraph, traceGraph } from '../../core/graph/GraphRunner';
import { layoutGraph } from '../../core/graph/layout';
import { COUNTERS, stateSpecs, type Graph } from '../../core/graph/types';

export type GraphSource =
  | { kind: 'generated'; generatorId: string; n: number; seed: number }
  | { kind: 'custom'; graph: Graph; version: number };

export interface GraphTraceRequest { id: number; algorithmId: string; source: GraphSource; start: number; maxEvents?: number }

export type GraphTraceResult =
  | { id: number; ok: true; graph: Graph; tape: EventTapeData; checkpoints: EventCheckpoints; summary: string[]; wallMs: number }
  | { id: number; ok: false; error: string; graph?: Graph };

/** Build the graph (with layout) for a source. Deterministic for a given source. */
export function buildGraph(source: GraphSource): Graph {
  if (source.kind === 'custom') {
    const g = source.graph;
    return g.positions ? g : { ...g, positions: layoutGraph(g, 'force') };
  }
  const { graph, positions, layout } = generateGraph(source.generatorId, source.n, source.seed);
  return { ...graph, positions: positions ?? layoutGraph(graph, layout) };
}

export function runGraphTraceJob(req: GraphTraceRequest): GraphTraceResult {
  let graph: Graph | undefined;
  try {
    graph = buildGraph(req.source);
    const algo = getGraphAlgorithm(req.algorithmId);
    const start = Math.max(0, Math.min(graph.labels.length - 1, req.start));
    const { tape, state } = traceGraph(algo, graph, start, req.maxEvents);
    const checkpoints = buildEventCheckpoints(initialState(stateSpecs(graph)), new EventTape(tape), COUNTERS);
    const wallMs = timeGraph(algo, graph, start);
    return { id: req.id, ok: true, graph, tape, checkpoints, summary: algo.summarize(graph, state), wallMs };
  } catch (err) {
    return { id: req.id, ok: false, error: err instanceof Error ? err.message : String(err), graph };
  }
}

export function graphTransferList(r: GraphTraceResult): ArrayBuffer[] {
  if (!r.ok) return [];
  return [...new EventTape(r.tape).buffers(), r.checkpoints.state.buffer as ArrayBuffer, r.checkpoints.counters.buffer as ArrayBuffer];
}
