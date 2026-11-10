import { useEffect, useState } from 'react';
import { EventTape } from '../../core/engine/EventTape';
import { EventTimeline } from '../../core/engine/EventTimeline';
import type { DSUWorkload } from '../../core/dsu/ops';
import { DSU_COUNTERS } from '../../core/dsu/types';
import type { DSUCompareResult, DSUCompareRow, DSUSource, DSUTraceResult } from './dsuTraceJob';

export type DSUTraceState =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | { status: 'ready'; timeline: EventTimeline; workload: DSUWorkload; opStarts: Int32Array; opResults: Int8Array; summary: string[]; wallMs: number };

export type DSUCompareState = { status: 'idle' | 'loading' } | { status: 'error'; error: string } | { status: 'ready'; rows: DSUCompareRow[]; ops: number };

export const dsuSourceKey = (s: DSUSource) => (s.kind === 'custom' ? `custom:${s.version}` : `${s.generatorId}:${s.n}:${s.seed}`);

let nextId = 1;
const spawn = () => new Worker(new URL('./dsu.worker.ts', import.meta.url), { type: 'module' });

export function useDSUTrace(variantId: string, source: DSUSource): DSUTraceState {
  const [state, setState] = useState<DSUTraceState>({ status: 'loading' });
  const key = dsuSourceKey(source);
  useEffect(() => {
    setState({ status: 'loading' });
    const id = nextId++, worker = spawn();
    worker.onmessage = (e: MessageEvent<DSUTraceResult>) => {
      const r = e.data;
      worker.terminate();
      if (r.id !== id) return;
      if (!r.ok) { setState({ status: 'error', error: r.error }); return; }
      setState({ status: 'ready', timeline: new EventTimeline(new EventTape(r.tape), r.checkpoints, DSU_COUNTERS), workload: r.workload, opStarts: r.opStarts, opResults: r.opResults, summary: r.summary, wallMs: r.wallMs });
    };
    worker.onerror = (e) => setState({ status: 'error', error: e.message || 'The union-find worker crashed.' });
    worker.postMessage({ type: 'trace', id, variantId, source });
    return () => worker.terminate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` captures `source`
  }, [variantId, key]);
  return state;
}

export function useDSUCompare(source: DSUSource, enabled: boolean): DSUCompareState {
  const [state, setState] = useState<DSUCompareState>({ status: 'idle' });
  const key = dsuSourceKey(source);
  useEffect(() => {
    if (!enabled) return;
    setState({ status: 'loading' });
    const id = nextId++, worker = spawn();
    worker.onmessage = (e: MessageEvent<DSUCompareResult>) => {
      const r = e.data;
      worker.terminate();
      if (r.id !== id) return;
      setState(r.ok ? { status: 'ready', rows: r.rows, ops: r.ops } : { status: 'error', error: r.error });
    };
    worker.postMessage({ type: 'compare', id, source });
    return () => worker.terminate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` captures `source`
  }, [key, enabled]);
  return state;
}
