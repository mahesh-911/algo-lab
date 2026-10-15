import { useEffect, useState } from 'react';
import { EventTape } from '../../core/engine/EventTape';
import { EventTimeline } from '../../core/engine/EventTimeline';
import { TREE_COUNTERS, type Op } from '../../core/tree/types';
import type { CompareRow, TreeCompareResult, TreeSource, TreeTraceResult } from './treeTraceJob';

export type TreeTraceState =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | { status: 'ready'; timeline: EventTimeline; ops: Op[]; opStarts: Int32Array; opResults: Int8Array; summary: string[]; wallMs: number };

export const treeSourceKey = (s: TreeSource) => (s.kind === 'custom' ? `custom:${s.version}` : `${s.generatorId}:${s.n}:${s.seed}`);

let nextId = 1;
const spawn = () => new Worker(new URL('./tree.worker.ts', import.meta.url), { type: 'module' });

export function useTreeTrace(structureId: string, source: TreeSource, t: number): TreeTraceState {
  const [state, setState] = useState<TreeTraceState>({ status: 'loading' });
  const key = treeSourceKey(source);
  useEffect(() => {
    setState({ status: 'loading' });
    const id = nextId++, worker = spawn();
    worker.onmessage = (e: MessageEvent<TreeTraceResult>) => {
      const r = e.data;
      worker.terminate();
      if (r.id !== id) return;
      if (!r.ok) { setState({ status: 'error', error: r.error }); return; }
      setState({ status: 'ready', timeline: new EventTimeline(new EventTape(r.tape), r.checkpoints, TREE_COUNTERS), ops: r.ops, opStarts: r.opStarts, opResults: r.opResults, summary: r.summary, wallMs: r.wallMs });
    };
    worker.onerror = (e) => setState({ status: 'error', error: e.message || 'The tree worker crashed.' });
    worker.postMessage({ type: 'trace', id, structureId, source, t });
    return () => worker.terminate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` captures `source`
  }, [structureId, key, t]);
  return state;
}

export type CompareState = { status: 'idle' | 'loading' } | { status: 'error'; error: string } | { status: 'ready'; rows: CompareRow[]; ops: number };

/** Runs the comparison only while `enabled` (the Compare tab is open). */
export function useTreeCompare(source: TreeSource, enabled: boolean): CompareState {
  const [state, setState] = useState<CompareState>({ status: 'idle' });
  const key = treeSourceKey(source);
  useEffect(() => {
    if (!enabled) return;
    setState({ status: 'loading' });
    const id = nextId++, worker = spawn();
    worker.onmessage = (e: MessageEvent<TreeCompareResult>) => {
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
