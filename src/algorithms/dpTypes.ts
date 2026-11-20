import type { Pseudocode } from '../pseudocode/pseudo';
import type { DPCtx } from '../core/dp/DPContext';
import type { DPInput, DPKind, TableShape } from '../core/dp/types';

export interface DPAlgorithm<K extends DPKind = DPKind> {
  /** Shown beside the visualization; `run` marks which line each step comes from. */
  pseudocode: Pseudocode;
  id: string;
  name: string;
  purpose: string;
  kind: K;
  /** The recurrence, shown in the inspector. */
  recurrence: string[];
  complexity: { time: string; space: string };
  /** Which counters mean something here (indices into DP_COUNTERS.names). */
  counters: number[];
  /** Largest sensible size for generated inputs (visual or numeric limits). */
  maxSize: number;
  /** Describes the `choice` recorded with a fill (which case of the recurrence won). */
  choiceLabel(choice: number, input: Extract<DPInput, { kind: K }>): string;
  shape(input: Extract<DPInput, { kind: K }>): TableShape;
  answerCapacity(input: Extract<DPInput, { kind: K }>): number;
  /** Show how many times each cell was visited (×n): the point of plain-recursion Fibonacci. */
  showVisits?: boolean;
  /** Optional nicer name for a cell than dp[r][c]. */
  cellName?(r: number, c: number, input: Extract<DPInput, { kind: K }>): string;
  run(ctx: DPCtx, input: Extract<DPInput, { kind: K }>): void;
  summarize(input: Extract<DPInput, { kind: K }>, state: readonly Float64Array[]): string[];
}

/** Erases K for registries; safe because the runner always pairs an algorithm with an input of its kind. */
export type AnyDPAlgorithm = DPAlgorithm<DPKind>;
export const asAny = <K extends DPKind>(a: DPAlgorithm<K>) => a as unknown as AnyDPAlgorithm;
