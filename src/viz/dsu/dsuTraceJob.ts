import { EventTape, initialState, Recorder, type EventTapeData } from '../../core/engine/EventTape';
import { buildEventCheckpoints, type EventCheckpoints } from '../../core/engine/EventTimeline';
import { forestShape } from '../../core/dsu/inspect';
import { generateDSU, type DSUWorkload } from '../../core/dsu/ops';
import { getDSUVariant, listDSUVariants, timeDSU, traceDSU } from '../../core/dsu/DSURunner';
import { C_HOPS, C_LINKS, C_REWRITES, DEV, DSU_COUNTERS, dsuSpecs, MAX_DSU_OPS } from '../../core/dsu/types';
import { runDSU, summarizeDSU } from '../../algorithms/dsu/variants';

export type DSUSource =
  | { kind: 'generated'; generatorId: string; n: number; seed: number }
  | { kind: 'custom'; workload: DSUWorkload; version: number };

export type DSURequest =
  | { type: 'trace'; id: number; variantId: string; source: DSUSource }
  | { type: 'compare'; id: number; source: DSUSource };

export type DSUTraceResult =
  | { type: 'trace'; id: number; ok: true; workload: DSUWorkload; tape: EventTapeData; checkpoints: EventCheckpoints; opStarts: Int32Array; opResults: Int8Array; summary: string[]; wallMs: number }
  | { type: 'trace'; id: number; ok: false; error: string };

export interface DSUCompareRow { id: string; label: string; height: number; hops: number; worstOp: number; rewrites: number; links: number; wallMs: number }
export type DSUCompareResult = { type: 'compare'; id: number; ok: true; rows: DSUCompareRow[]; ops: number } | { type: 'compare'; id: number; ok: false; error: string };

export function resolveDSU(source: DSUSource): DSUWorkload {
  const w = source.kind === 'custom' ? source.workload : generateDSU(source.generatorId, source.n, source.seed);
  if (w.ops.length > MAX_DSU_OPS) throw new Error(`Too many operations (${w.ops.length}); the limit is ${MAX_DSU_OPS}.`);
  return w;
}

export function runDSUTrace(req: Extract<DSURequest, { type: 'trace' }>): DSUTraceResult {
  try {
    const w = resolveDSU(req.source), v = getDSUVariant(req.variantId);
    const { specs, tape, state } = traceDSU(v, w.n, w.ops);
    const T = new EventTape(tape);
    const opStarts = new Int32Array(w.ops.length).fill(-1), opResults = new Int8Array(w.ops.length).fill(-1);
    for (let k = 0; k < T.length; k++) {
      if (tape.kind[k] === DEV.opStart) opStarts[tape.a[k]] = k;
      else if (tape.kind[k] === DEV.opEnd) opResults[tape.a[k]] = tape.b[k];
    }
    return {
      type: 'trace', id: req.id, ok: true, workload: w, tape, opStarts, opResults,
      checkpoints: buildEventCheckpoints(initialState(specs), T, DSU_COUNTERS),
      summary: summarizeDSU(v, w.n, state), wallMs: timeDSU(v, w.n, w.ops),
    };
  } catch (err) {
    return { type: 'trace', id: req.id, ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function runDSUCompare(req: Extract<DSURequest, { type: 'compare' }>): DSUCompareResult {
  try {
    const w = resolveDSU(req.source);
    const rows = listDSUVariants().map((v) => {
      const c = new Float64Array(DSU_COUNTERS.names.length);
      let opHops = 0, worst = 0;
      const rec = new Recorder(dsuSpecs(w.n), false, Infinity, (k) => {
        if (k === DEV.opStart) { worst = Math.max(worst, opHops); opHops = 0; }
        const ci = DSU_COUNTERS.counterOf[k];
        if (ci >= 0) c[ci]++;
        if (ci === C_HOPS) opHops++;
      });
      runDSU(v, rec, w.n, w.ops);
      worst = Math.max(worst, opHops);
      return { id: v.id, label: v.name, height: forestShape(rec.state).height, hops: c[C_HOPS], worstOp: worst, rewrites: c[C_REWRITES], links: c[C_LINKS], wallMs: timeDSU(v, w.n, w.ops) };
    });
    return { type: 'compare', id: req.id, ok: true, rows, ops: w.ops.length };
  } catch (err) {
    return { type: 'compare', id: req.id, ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function dsuTransferList(r: DSUTraceResult): ArrayBuffer[] {
  if (!r.ok) return [];
  return [...new EventTape(r.tape).buffers(), r.checkpoints.state.buffer, r.checkpoints.counters.buffer, r.opStarts.buffer, r.opResults.buffer] as ArrayBuffer[];
}
