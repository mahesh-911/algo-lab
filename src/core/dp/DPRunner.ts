import { DP_ALGORITHMS } from '../../algorithms/dp';
import type { AnyDPAlgorithm } from '../../algorithms/dpTypes';
import { Recorder } from '../engine/EventTape';
import { createDPCtx } from './DPContext';
import { DP_COUNTERS, dpStateSpecs, MAX_DP_CELLS, type DPInput } from './types';

const byId = new Map(DP_ALGORITHMS.map((a) => [a.id, a]));
export const listDPAlgorithms = () => DP_ALGORITHMS;
export function getDPAlgorithm(id: string): AnyDPAlgorithm {
  const a = byId.get(id);
  if (!a) throw new Error(`Unknown DP algorithm "${id}"`);
  return a;
}

export function prepare(algo: AnyDPAlgorithm, input: DPInput) {
  if (input.kind !== algo.kind) throw new Error(`${algo.name} needs ${algo.kind} input, got ${input.kind}.`);
  const shape = algo.shape(input);
  const cells = shape.rows * shape.cols;
  if (cells > MAX_DP_CELLS) {
    throw new Error(`That table would have ${cells.toLocaleString()} cells; the limit is ${MAX_DP_CELLS.toLocaleString()}. Use a smaller input.`);
  }
  return { shape, specs: dpStateSpecs(shape, algo.answerCapacity(input)) };
}

/** Buffered mode: every event and write, for visualization. */
export function traceDP(algo: AnyDPAlgorithm, input: DPInput, maxEvents?: number) {
  const { shape, specs } = prepare(algo, input);
  const rec = new Recorder(specs, true, maxEvents);
  algo.run(createDPCtx(shape, rec), input);
  return { shape, specs, tape: rec.finish(), state: rec.state };
}

/** Counting mode: counters only. */
export function countDP(algo: AnyDPAlgorithm, input: DPInput) {
  const { shape, specs } = prepare(algo, input);
  const counters = new Float64Array(DP_COUNTERS.names.length);
  const rec = new Recorder(specs, false, Infinity, (k) => { const c = DP_COUNTERS.counterOf[k]; if (c >= 0) counters[c]++; });
  algo.run(createDPCtx(shape, rec), input);
  return { counters, state: rec.state };
}

/** Timing mode: maintains state, records nothing. */
export function timeDP(algo: AnyDPAlgorithm, input: DPInput): number {
  const { shape, specs } = prepare(algo, input);
  const rec = new Recorder(specs, false);
  const t0 = performance.now();
  algo.run(createDPCtx(shape, rec), input);
  return performance.now() - t0;
}
