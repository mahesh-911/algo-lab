import { useEffect, useState } from 'react';
import { StepTape } from '../core/StepTape';
import { Timeline } from '../core/Timeline';
import type { TraceResult, TraceSource } from './traceJob';

export type TraceState =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | { status: 'ready'; timeline: Timeline; tape: StepTape; wallMs: number; sorted: boolean };

let nextId = 1;

/**
 * Runs a trace in a dedicated worker so the UI never blocks. Changing the inputs
 * terminates the in-flight worker (a long trace can't be interrupted any other way).
 */
export function useTrace(algorithmId: string, source: TraceSource): TraceState {
  const [state, setState] = useState<TraceState>({ status: 'loading' });
  const key = source.kind === 'custom'
    ? `custom|${source.version}`
    : `${source.generatorId}|${source.n}|${source.seed}`;

  useEffect(() => {
    setState({ status: 'loading' });
    const id = nextId++;
    const worker = new Worker(new URL('./trace.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<TraceResult>) => {
      const r = e.data;
      worker.terminate();
      if (r.id !== id) return;
      if (!r.ok) { setState({ status: 'error', error: r.error }); return; }
      const tape = new StepTape(r.tape);
      setState({ status: 'ready', timeline: new Timeline(tape, r.checkpoints), tape, wallMs: r.wallMs, sorted: r.sorted });
    };
    worker.onerror = (e) => { setState({ status: 'error', error: e.message || 'The visualization worker crashed.' }); };
    worker.postMessage({ id, algorithmId, source });
    return () => worker.terminate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` captures `source`
  }, [algorithmId, key]);

  return state;
}
