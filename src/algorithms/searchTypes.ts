import type { ArrayCtx, TextCtx } from '../core/search/SearchContext';
import type { Pseudocode } from '../pseudocode/pseudo';

interface Base {
  id: string; name: string; purpose: string; cost: string;
  /** Shown beside the visualization; `run` marks which line each step comes from. */
  pseudocode: Pseudocode;
}
export interface ArraySearch extends Base { kind: 'array'; /** What the answer index means. */ answers: string; run(ctx: ArrayCtx): void }
export interface TextSearch extends Base { kind: 'text'; preprocessing: string; run(ctx: TextCtx): void }
export type SearchAlgorithm = ArraySearch | TextSearch;
