import type { SortCtx } from '../core/SortContext';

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
}

export const QUADRATIC_LIMIT = 10_000;
export const NO_LIMIT = Number.POSITIVE_INFINITY;
