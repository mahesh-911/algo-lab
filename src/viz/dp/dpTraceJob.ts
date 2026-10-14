import { EventTape, initialState, type EventTapeData } from '../../core/engine/EventTape';
import { buildEventCheckpoints, type EventCheckpoints } from '../../core/engine/EventTimeline';
import { generateDPInput } from '../../core/dp/generators';
import { getDPAlgorithm, timeDP, traceDP } from '../../core/dp/DPRunner';
import { DP_COUNTERS, type DPInput, type TableShape } from '../../core/dp/types';

export type DPSource =
  | { kind: 'generated'; generatorId: string; size: number; seed: number }
  | { kind: 'custom'; input: DPInput; version: number };

export interface DPTraceRequest { id: number; algorithmId: string; source: DPSource; maxEvents?: number }

export type DPTraceResult =
  | { id: number; ok: true; input: DPInput; shape: TableShape; tape: EventTapeData; checkpoints: EventCheckpoints; summary: string[]; wallMs: number }
  | { id: number; ok: false; error: string };

export function resolveDPInput(source: DPSource): DPInput {
  return source.kind === 'custom' ? source.input : generateDPInput(source.generatorId, source.size, source.seed);
}

export function runDPTraceJob(req: DPTraceRequest): DPTraceResult {
  try {
    const algo = getDPAlgorithm(req.algorithmId);
    const input = resolveDPInput(req.source);
    const { shape, specs, tape, state } = traceDP(algo, input, req.maxEvents);
    const checkpoints = buildEventCheckpoints(initialState(specs), new EventTape(tape), DP_COUNTERS);
    const wallMs = timeDP(algo, input);
    return { id: req.id, ok: true, input, shape, tape, checkpoints, summary: algo.summarize(input, state), wallMs };
  } catch (err) {
    return { id: req.id, ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function dpTransferList(r: DPTraceResult): ArrayBuffer[] {
  if (!r.ok) return [];
  return [...new EventTape(r.tape).buffers(), r.checkpoints.state.buffer as ArrayBuffer, r.checkpoints.counters.buffer as ArrayBuffer];
}
