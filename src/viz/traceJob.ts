import { generateInput } from '../core/generators';
import type { Metrics } from '../core/Metrics';
import { getSort } from '../core/registry';
import { DEFAULT_MAX_STEPS, numberOptions, timeSort, traceToTape } from '../core/Runner';
import { StepTape, type TapeData } from '../core/StepTape';
import { buildCheckpoints, type Checkpoints } from '../core/Timeline';

export type TraceSource =
  | { kind: 'generated'; generatorId: string; n: number; seed: number }
  | { kind: 'custom'; values: Float64Array; version: number };

export interface TraceRequest { id: number; algorithmId: string; source: TraceSource; maxSteps?: number }

export type TraceResult =
  | { id: number; ok: true; initial: Float64Array; tape: TapeData; checkpoints: Checkpoints; metrics: Metrics; sorted: boolean; wallMs: number }
  | { id: number; ok: false; error: string };

/** Pure: everything the visualizer needs for one run. Runs inside the trace worker. */
export function runTraceJob(req: TraceRequest): TraceResult {
  try {
    const algo = getSort(req.algorithmId);
    const input = req.source.kind === 'custom'
      ? Array.from(req.source.values)
      : generateInput(req.source.generatorId, req.source.n, req.source.seed);
    const traced = traceToTape(algo, input, req.maxSteps ?? DEFAULT_MAX_STEPS);
    const wallMs = timeSort(algo, input, numberOptions).timeMs;
    const initial = Float64Array.from(input);
    const checkpoints = buildCheckpoints(initial, new StepTape(traced.tape));
    return { id: req.id, ok: true, initial, tape: traced.tape, checkpoints, metrics: traced.metrics, sorted: traced.sorted, wallMs };
  } catch (err) {
    return { id: req.id, ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function transferList(r: TraceResult): ArrayBuffer[] {
  if (!r.ok) return [];
  const t = r.tape;
  return [r.initial.buffer, t.type.buffer, t.a.buffer, t.b.buffer, t.value.buffer,
    r.checkpoints.values.buffer, r.checkpoints.metrics.buffer] as ArrayBuffer[];
}
