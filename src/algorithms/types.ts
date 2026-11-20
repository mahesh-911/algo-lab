import type { SortCtx } from '../core/SortContext';
import type { Pseudocode } from '../pseudocode/pseudo';

export interface Complexity { best: string; average: string; worst: string; space: string }

export interface SortAlgorithm {
  id: string;
  name: string;
  kind: 'comparison' | 'integer';
  stable: boolean;
  inPlace: boolean;
  complexity: Complexity;
  /** Benchmarks skip inputs larger than this (keeps quadratic sorts from freezing the lab). */
  maxBenchN: number;
  /** Pure: touches data only through ctx. */
  run: <T>(ctx: SortCtx<T>) => void;
  /** Shown beside the visualization; `run` marks which line each step comes from. */
  pseudocode: Pseudocode;
}

export const QUADRATIC_LIMIT = 10_000;
export const NO_LIMIT = Number.POSITIVE_INFINITY;
