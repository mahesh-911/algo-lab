import { useEffect, useState } from 'react';
import { EventTape } from '../../core/engine/EventTape';
import { EventTimeline } from '../../core/engine/EventTimeline';
import { SEARCH_COUNTERS, type SearchInput } from '../../core/search/types';
import type { SearchCompareResult, SearchCompareRow, SearchTraceResult } from './searchJob';

export type SearchTraceState =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | { status: 'ready'; timeline: EventTimeline; input: SearchInput; matches: number[]; summary: string[]; wallMs: number };

export type SearchCompareState = { status: 'idle' | 'loading' } | { status: 'error'; error: string } | { status: 'ready'; rows: SearchCompareRow[]; input: SearchInput };

let nextId = 1;
const spawn = () => new Worker(new URL('./search.worker.ts', import.meta.url), { type: 'module' });

/** `inputKey` must change whenever `input` does (inputs can be large, so they aren't compared). */
export function useSearchTrace(algorithmId: string, input: SearchInput | null, inputKey: string, inputError: string | null): SearchTraceState {
  const [state, setState] = useState<SearchTraceState>({ status: 'loading' });
  useEffect(() => {
    if (inputError || !input) { setState({ status: 'error', error: inputError ?? 'No input.' }); return; }
    setState({ status: 'loading' });
    const id = nextId++, worker = spawn();
    worker.onmessage = (e: MessageEvent<SearchTraceResult>) => {
      const r = e.data;
      worker.terminate();
      if (r.id !== id) return;
      if (!r.ok) { setState({ status: 'error', error: r.error }); return; }
      setState({ status: 'ready', timeline: new EventTimeline(new EventTape(r.tape), r.checkpoints, SEARCH_COUNTERS), input, matches: r.matches, summary: r.summary, wallMs: r.wallMs });
    };
    worker.onerror = (e) => setState({ status: 'error', error: e.message || 'The search worker crashed.' });
    worker.postMessage({ type: 'trace', id, algorithmId, input });
    return () => worker.terminate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `inputKey` captures `input`
  }, [algorithmId, inputKey, inputError]);
  return state;
}

export function useSearchCompare(input: SearchInput | null, inputKey: string, enabled: boolean): SearchCompareState {
  const [state, setState] = useState<SearchCompareState>({ status: 'idle' });
  useEffect(() => {
    if (!enabled || !input) return;
    setState({ status: 'loading' });
    const id = nextId++, worker = spawn();
    worker.onmessage = (e: MessageEvent<SearchCompareResult>) => {
      const r = e.data;
      worker.terminate();
      if (r.id !== id) return;
      setState(r.ok ? { status: 'ready', rows: r.rows, input } : { status: 'error', error: r.error });
    };
    worker.postMessage({ type: 'compare', id, input });
    return () => worker.terminate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `inputKey` captures `input`
  }, [inputKey, enabled]);
  return state;
}
