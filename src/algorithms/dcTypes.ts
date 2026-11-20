import type { DCCtx } from '../core/dc/DCContext';
import type { DCInput, DCKind } from '../core/dc/types';
import type { Pseudocode } from '../pseudocode/pseudo';

export interface DCAlgorithm<K extends DCKind = DCKind> {
  id: string;
  name: string;
  kind: K;
  purpose: string;
  /** The recurrence and its solution, shown in the inspector. */
  recurrence: string[];
  complexity: { time: string; naive: string; space: string };
  pseudocode: Pseudocode;
  run(ctx: DCCtx, input: Extract<DCInput, { kind: K }>): string;
}
export type AnyDCAlgorithm = DCAlgorithm<'numbers'> | DCAlgorithm<'matrices'> | DCAlgorithm<'points'>;
