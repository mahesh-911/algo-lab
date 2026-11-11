import { SEARCH_ALGORITHMS } from '../../algorithms/search';
import type { SearchAlgorithm } from '../../algorithms/searchTypes';
import { Recorder } from '../engine/EventTape';
import { createArrayCtx, createTextCtx } from './SearchContext';
import { checkText } from './inputs';
import { arraySpecs, MAX_ARRAY, SEARCH_COUNTERS, textSpecs, type SearchInput } from './types';

const byId = new Map(SEARCH_ALGORITHMS.map((a) => [a.id, a]));
export const listSearchAlgorithms = () => SEARCH_ALGORITHMS;
export function getSearchAlgorithm(id: string): SearchAlgorithm {
  const a = byId.get(id);
  if (!a) throw new Error(`Unknown search algorithm "${id}"`);
  return a;
}

export function searchSpecs(input: SearchInput) {
  return input.kind === 'array' ? arraySpecs(input.values.length) : textSpecs(input.text.length, input.pattern.length);
}

function check(algo: SearchAlgorithm, input: SearchInput) {
  if (algo.kind !== input.kind) throw new Error(`${algo.name} needs ${algo.kind === 'array' ? 'a sorted array' : 'a text and a pattern'}.`);
  if (input.kind === 'array') {
    const v = input.values;
    if (!v.length) throw new Error('The array is empty.');
    if (v.length > MAX_ARRAY) throw new Error(`The array has ${v.length.toLocaleString()} values; the limit is ${MAX_ARRAY.toLocaleString()}.`);
    for (let i = 1; i < v.length; i++) if (v[i - 1] > v[i]) throw new Error('Binary search needs a sorted array.');
    if (!Number.isFinite(input.target)) throw new Error('The target must be a number.');
  } else {
    const why = checkText(input.text, input.pattern);
    if (why) throw new Error(why);
  }
}

function run(algo: SearchAlgorithm, rec: Recorder, input: SearchInput) {
  if (algo.kind === 'array' && input.kind === 'array') algo.run(createArrayCtx(rec, input.values, input.target));
  else if (algo.kind === 'text' && input.kind === 'text') algo.run(createTextCtx(rec, input.text, input.pattern));
}

export function traceSearch(algo: SearchAlgorithm, input: SearchInput, maxEvents?: number) {
  check(algo, input);
  const specs = searchSpecs(input);
  const rec = new Recorder(specs, true, maxEvents);
  run(algo, rec, input);
  return { specs, tape: rec.finish(), state: rec.state };
}

export function countSearch(algo: SearchAlgorithm, input: SearchInput, onEvent?: (kind: number) => void) {
  check(algo, input);
  const counters = new Float64Array(SEARCH_COUNTERS.names.length);
  const rec = new Recorder(searchSpecs(input), false, Infinity, (k) => { const c = SEARCH_COUNTERS.counterOf[k]; if (c >= 0) counters[c]++; onEvent?.(k); });
  run(algo, rec, input);
  return { counters, state: rec.state };
}

export function timeSearch(algo: SearchAlgorithm, input: SearchInput): number {
  check(algo, input);
  const rec = new Recorder(searchSpecs(input), false);
  const t0 = performance.now();
  run(algo, rec, input);
  return performance.now() - t0;
}
