import { EventTape, initialState, type EventTapeData } from '../../core/engine/EventTape';
import { buildEventCheckpoints, countEvents, type EventCheckpoints } from '../../core/engine/EventTimeline';
import { summarizeSearch } from '../../core/search/describe';
import { countSearch, getSearchAlgorithm, listSearchAlgorithms, timeSearch, traceSearch } from '../../core/search/SearchRunner';
import { SEARCH_COUNTERS, SEV, type SearchInput } from '../../core/search/types';

export type SearchRequest =
  | { type: 'trace'; id: number; algorithmId: string; input: SearchInput }
  | { type: 'compare'; id: number; input: SearchInput };

export type SearchTraceResult =
  | { type: 'trace'; id: number; ok: true; tape: EventTapeData; checkpoints: EventCheckpoints; matches: number[]; summary: string[]; wallMs: number }
  | { type: 'trace'; id: number; ok: false; error: string };

export interface SearchCompareRow { id: string; label: string; counters: number[]; work: number; wallMs: number }
export type SearchCompareResult = { type: 'compare'; id: number; ok: true; rows: SearchCompareRow[] } | { type: 'compare'; id: number; ok: false; error: string };

const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

export function runSearchTrace(req: Extract<SearchRequest, { type: 'trace' }>): SearchTraceResult {
  try {
    const algo = getSearchAlgorithm(req.algorithmId);
    const { specs, tape } = traceSearch(algo, req.input);
    const T = new EventTape(tape);
    const matches: number[] = [];
    for (let k = 0; k < T.length; k++) if (tape.kind[k] === SEV.found) matches.push(tape.a[k]);
    return {
      type: 'trace', id: req.id, ok: true, tape, matches,
      checkpoints: buildEventCheckpoints(initialState(specs), T, SEARCH_COUNTERS),
      summary: summarizeSearch(algo, req.input, countEvents(T, SEARCH_COUNTERS)),
      wallMs: timeSearch(algo, req.input),
    };
  } catch (err) {
    return { type: 'trace', id: req.id, ok: false, error: message(err) };
  }
}

/** Same input through every algorithm of its kind. "Work" = comparisons + preprocessing + hash updates. */
export function runSearchCompare(req: Extract<SearchRequest, { type: 'compare' }>): SearchCompareResult {
  try {
    const rows = listSearchAlgorithms().filter((a) => a.kind === req.input.kind).map((a) => {
      const c = Array.from(countSearch(a, req.input).counters);
      let wallMs = 0;
      for (let r = 0; r < 3; r++) wallMs += timeSearch(a, req.input);
      return { id: a.id, label: a.name, counters: c, work: c[0] + c[2] + c[3], wallMs: wallMs / 3 };
    });
    return { type: 'compare', id: req.id, ok: true, rows };
  } catch (err) {
    return { type: 'compare', id: req.id, ok: false, error: message(err) };
  }
}

export function searchTransferList(r: SearchTraceResult): ArrayBuffer[] {
  if (!r.ok) return [];
  return [...new EventTape(r.tape).buffers(), r.checkpoints.state.buffer, r.checkpoints.counters.buffer] as ArrayBuffer[];
}
