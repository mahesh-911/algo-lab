import { useEffect, useState } from 'react';
import { EventTape } from '../../core/engine/EventTape';
import { EventTimeline } from '../../core/engine/EventTimeline';
import { DP_COUNTERS, type DPInput, type TableShape } from '../../core/dp/types';
import type { DPSource, DPTraceResult } from './dpTraceJob';

export type DPTraceState =
  | { status: 'loading'; shape: TableShape | null }
  | { status: 'error'; error: string; shape: TableShape | null }
  | { status: 'ready'; timeline: EventTimeline; input: DPInput; shape: TableShape; summary: string[]; wallMs: number };

let nextId = 1;
export const dpSourceKey = (s: DPSource) => (s.kind === 'custom' ? `custom:${s.version}` : `${s.generatorId}:${s.size}:${s.seed}`);

export function useDPTrace(algorithmId: string, source: DPSource): DPTraceState {
  const [state, setState] = useState<DPTraceState>({ status: 'loading', shape: null });
  const key = dpSourceKey(source);

  useEffect(() => {
    setState((s) => ({ status: 'loading', shape: s.shape }));
    const id = nextId++;
    const worker = new Worker(new URL('./dp.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<DPTraceResult>) => {
      const r = e.data;
      worker.terminate();
      if (r.id !== id) return;
      if (!r.ok) { setState({ status: 'error', error: r.error, shape: null }); return; }
      setState({ status: 'ready', timeline: new EventTimeline(new EventTape(r.tape), r.checkpoints, DP_COUNTERS), input: r.input, shape: r.shape, summary: r.summary, wallMs: r.wallMs });
    };
    worker.onerror = (e) => setState({ status: 'error', error: e.message || 'The DP worker crashed.', shape: null });
    worker.postMessage({ id, algorithmId, source });
    return () => worker.terminate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` captures `source`
  }, [algorithmId, key]);

  return state;
}
