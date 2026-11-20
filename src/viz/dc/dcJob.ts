import { EventTape, initialState, type EventTapeData } from '../../core/engine/EventTape';
import { buildEventCheckpoints, type EventCheckpoints } from '../../core/engine/EventTimeline';
import { benchMatrices, benchNumbers, benchPoints, type BenchResult } from '../../core/dc/bench';
import { getDCAlgorithm, totals, traceDC } from '../../core/dc/DCRunner';
import { DC_COUNTERS, type CallInfo, type DCInput, type DCKind } from '../../core/dc/types';

export type DCRequest = { type: 'trace'; id: number; algorithmId: string; input: DCInput } | { type: 'bench'; id: number; kind: DCKind };
export type DCTraceResult =
  | { type: 'trace'; id: number; ok: true; tape: EventTapeData; checkpoints: EventCheckpoints; calls: CallInfo[]; result: string; totals: ReturnType<typeof totals>; wallMs: number }
  | { type: 'trace'; id: number; ok: false; error: string };
export type DCBenchResult = { type: 'bench'; id: number; ok: true; result: BenchResult } | { type: 'bench'; id: number; ok: false; error: string };

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function runDCTrace(req: Extract<DCRequest, { type: 'trace' }>): DCTraceResult {
  try {
    const t0 = performance.now();
    const r = traceDC(getDCAlgorithm(req.algorithmId), req.input);
    const wallMs = performance.now() - t0;
    const T = new EventTape(r.tape);
    return { type: 'trace', id: req.id, ok: true, tape: r.tape, checkpoints: buildEventCheckpoints(initialState(r.specs), T, DC_COUNTERS), calls: r.calls, result: r.result, totals: totals(r.state), wallMs };
  } catch (e) {
    return { type: 'trace', id: req.id, ok: false, error: message(e) };
  }
}

export function runDCBench(req: Extract<DCRequest, { type: 'bench' }>): DCBenchResult {
  try {
    const result = req.kind === 'numbers' ? benchNumbers() : req.kind === 'matrices' ? benchMatrices() : benchPoints();
    return { type: 'bench', id: req.id, ok: true, result };
  } catch (e) {
    return { type: 'bench', id: req.id, ok: false, error: message(e) };
  }
}

export function dcTransferList(r: DCTraceResult): ArrayBuffer[] {
  return r.ok ? [...new EventTape(r.tape).buffers(), r.checkpoints.state.buffer, r.checkpoints.counters.buffer] as ArrayBuffer[] : [];
}
