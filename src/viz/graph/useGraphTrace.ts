import { useEffect, useState } from 'react';
import { EventTape } from '../../core/engine/EventTape';
import { EventTimeline } from '../../core/engine/EventTimeline';
import { COUNTERS, type Graph } from '../../core/graph/types';
import type { GraphSource, GraphTraceResult } from './graphTraceJob';

export type GraphTraceState =
  | { status: 'loading'; graph: Graph | null }
  | { status: 'error'; error: string; graph: Graph | null }
  | { status: 'ready'; timeline: EventTimeline; graph: Graph; summary: string[]; wallMs: number };

let nextId = 1;

export const graphSourceKey = (s: GraphSource) => (s.kind === 'custom' ? `custom:${s.version}` : `${s.generatorId}:${s.n}:${s.seed}`);

/** Runs the graph trace in a worker; a new request terminates the old worker. */
export function useGraphTrace(algorithmId: string, source: GraphSource, start: number): GraphTraceState {
  const [state, setState] = useState<GraphTraceState>({ status: 'loading', graph: null });
  const key = graphSourceKey(source);

  useEffect(() => {
    setState((s) => ({ status: 'loading', graph: s.graph }));
    const id = nextId++;
    const worker = new Worker(new URL('./graph.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<GraphTraceResult>) => {
      const r = e.data;
      worker.terminate();
      if (r.id !== id) return;
      if (!r.ok) { setState({ status: 'error', error: r.error, graph: r.graph ?? null }); return; }
      const tape = new EventTape(r.tape);
      setState({ status: 'ready', timeline: new EventTimeline(tape, r.checkpoints, COUNTERS), graph: r.graph, summary: r.summary, wallMs: r.wallMs });
    };
    worker.onerror = (e) => setState({ status: 'error', error: e.message || 'The graph worker crashed.', graph: null });
    worker.postMessage({ id, algorithmId, source, start });
    return () => worker.terminate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` captures `source`
  }, [algorithmId, key, start]);

  return state;
}
