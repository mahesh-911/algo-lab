import type { SortAlgorithm } from '../algorithms/types';
import { accumulate, emptyMetrics, type Metrics } from './Metrics';
import { createCtx, createRawCtx, type Comparator, type KeyFn } from './SortContext';
import type { Step } from './Step';

export interface RunOptions<T> { cmp: Comparator<T>; key: KeyFn<T> }
export const numberOptions: RunOptions<number> = { cmp: (a, b) => a - b, key: (x) => x };

export const DEFAULT_MAX_STEPS = 3_000_000;

export class StepLimitError extends Error {
  constructor(limit: number) {
    super(`This run needs more than ${limit.toLocaleString()} steps, which is too many to visualize. Lower N, or use Benchmark.`);
    this.name = 'StepLimitError';
  }
}

export function isSorted<T>(arr: readonly T[], cmp: Comparator<T>): boolean {
  for (let i = 1; i < arr.length; i++) if (cmp(arr[i - 1], arr[i]) > 0) return false;
  return true;
}

export interface TraceResult<T> {
  initial: T[]; final: T[]; steps: Step<T>[]; metrics: Metrics; sorted: boolean;
}

/** Buffered mode: keeps every step. For small-N visualization. */
export function traceSort<T>(algo: SortAlgorithm, input: readonly T[], opts: RunOptions<T>,
  maxSteps = DEFAULT_MAX_STEPS): TraceResult<T> {
  const arr = input.slice();
  const steps: Step<T>[] = [];
  const metrics = emptyMetrics();
  algo.run(createCtx(arr, opts.cmp, opts.key, (s) => {
    if (steps.length >= maxSteps) throw new StepLimitError(maxSteps);
    steps.push(s);
    accumulate(metrics, s);
  }));
  return { initial: input.slice(), final: arr, steps, metrics, sorted: isSorted(arr, opts.cmp) };
}

/** Streaming mode: counts steps, stores none. Memory is O(1) in the step count. */
export function countSort<T>(algo: SortAlgorithm, input: readonly T[], opts: RunOptions<T>) {
  const arr = input.slice();
  const metrics = emptyMetrics();
  algo.run(createCtx(arr, opts.cmp, opts.key, (s) => accumulate(metrics, s)));
  return { final: arr, metrics, sorted: isSorted(arr, opts.cmp) };
}

/** Timing mode: no instrumentation at all. */
export function timeSort<T>(algo: SortAlgorithm, input: readonly T[], opts: RunOptions<T>) {
  const arr = input.slice();
  const t0 = performance.now();
  algo.run(createRawCtx(arr, opts.cmp, opts.key));
  return { final: arr, timeMs: performance.now() - t0 };
}
