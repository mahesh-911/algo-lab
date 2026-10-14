import { GRAPH_ALGORITHMS } from '../../algorithms/graph';
import { incompatibility, type GraphAlgorithm } from '../../algorithms/graphTypes';
import { Recorder, type EventTapeData } from '../engine/EventTape';
import { createGraphCtx } from './GraphContext';
import { COUNTERS, stateSpecs, type Graph } from './types';

const byId = new Map(GRAPH_ALGORITHMS.map((a) => [a.id, a]));
export const listGraphAlgorithms = () => GRAPH_ALGORITHMS;
export function getGraphAlgorithm(id: string): GraphAlgorithm {
  const a = byId.get(id);
  if (!a) throw new Error(`Unknown graph algorithm "${id}"`);
  return a;
}

function check(algo: GraphAlgorithm, g: Graph, start: number) {
  const why = incompatibility(algo, g);
  if (why) throw new Error(why);
  if (algo.usesStart && (start < 0 || start >= g.labels.length)) throw new Error(`Start node ${start} is not in the graph.`);
}

/** Buffered mode: record every event and write (for visualization). */
export function traceGraph(algo: GraphAlgorithm, g: Graph, start: number, maxEvents?: number) {
  check(algo, g, start);
  const rec = new Recorder(stateSpecs(g), true, maxEvents);
  algo.run(createGraphCtx(g, rec), start);
  return { tape: rec.finish(), state: rec.state };
}

/** Counting mode: event counters only, nothing stored. */
export function countGraph(algo: GraphAlgorithm, g: Graph, start: number) {
  check(algo, g, start);
  const counters = new Float64Array(COUNTERS.names.length);
  const rec = new Recorder(stateSpecs(g), false, Infinity, (kind) => { const c = COUNTERS.counterOf[kind]; if (c >= 0) counters[c]++; });
  algo.run(createGraphCtx(g, rec), start);
  return { counters, state: rec.state };
}

/** Timing mode: maintains state but records nothing. */
export function timeGraph(algo: GraphAlgorithm, g: Graph, start: number): number {
  check(algo, g, start);
  const rec = new Recorder(stateSpecs(g), false);
  const t0 = performance.now();
  algo.run(createGraphCtx(g, rec), start);
  return performance.now() - t0;
}

export type { EventTapeData };
