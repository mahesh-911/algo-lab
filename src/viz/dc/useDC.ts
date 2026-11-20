import { useCallback, useEffect, useRef, useState } from 'react';
import { EventTape } from '../../core/engine/EventTape';
import { EventTimeline } from '../../core/engine/EventTimeline';
import type { BenchResult } from '../../core/dc/bench';
import type { totals } from '../../core/dc/DCRunner';
import { DC_COUNTERS, type CallInfo, type DCInput, type DCKind } from '../../core/dc/types';
import type { DCBenchResult, DCTraceResult } from './dcJob';

export type DCTraceState =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | { status: 'ready'; timeline: EventTimeline; input: DCInput; calls: CallInfo[]; result: string; totals: ReturnType<typeof totals>; wallMs: number };

let nextId = 1;
const spawn = () => new Worker(new URL('./dc.worker.ts', import.meta.url), { type: 'module' });

/** `inputKey` must change whenever `input` does. */
export function useDCTrace(algorithmId: string, input: DCInput | null, inputKey: string): DCTraceState {
  const [state, setState] = useState<DCTraceState>({ status: 'loading' });
  useEffect(() => {
    if (!input) { setState({ status: 'error', error: 'No input.' }); return; }
    setState({ status: 'loading' });
    const id = nextId++, worker = spawn();
    worker.onmessage = (e: MessageEvent<DCTraceResult>) => {
      const r = e.data;
      worker.terminate();
      if (r.id !== id) return;
      if (!r.ok) { setState({ status: 'error', error: r.error }); return; }
      setState({ status: 'ready', timeline: new EventTimeline(new EventTape(r.tape), r.checkpoints, DC_COUNTERS), input, calls: r.calls, result: r.result, totals: r.totals, wallMs: r.wallMs });
    };
    worker.onerror = (e) => setState({ status: 'error', error: e.message || 'The worker crashed.' });
    worker.postMessage({ type: 'trace', id, algorithmId, input });
    return () => worker.terminate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- inputKey captures input
  }, [algorithmId, inputKey]);
  return state;
}

export type BenchState = { status: 'idle' } | { status: 'running' } | { status: 'error'; error: string } | { status: 'ready'; result: BenchResult; at: number };

/** Benchmarks run only when asked (they take a few seconds); results are kept per kind until rerun. */
export function useDCBench() {
  const [byKind, setByKind] = useState<Partial<Record<DCKind, BenchState>>>({});
  const workers = useRef(new Map<DCKind, Worker>());
  useEffect(() => () => { for (const w of workers.current.values()) w.terminate(); }, []);
  const run = useCallback((kind: DCKind) => {
    workers.current.get(kind)?.terminate();
    const id = nextId++, worker = spawn();
    workers.current.set(kind, worker);
    setByKind((s) => ({ ...s, [kind]: { status: 'running' } }));
    worker.onmessage = (e: MessageEvent<DCBenchResult>) => {
      worker.terminate(); workers.current.delete(kind);
      const r = e.data;
      if (r.id === id) setByKind((s) => ({ ...s, [kind]: r.ok ? { status: 'ready', result: r.result, at: Date.now() } : { status: 'error', error: r.error } }));
    };
    worker.onerror = (e) => setByKind((s) => ({ ...s, [kind]: { status: 'error', error: e.message || 'The benchmark crashed.' } }));
    worker.postMessage({ type: 'bench', id, kind });
  }, []);
  return { byKind, run };
}
