import type { MarkTag, Step } from './Step';

export type Comparator<T> = (a: T, b: T) => number;
export type KeyFn<T> = (v: T) => number;
export type Sink<T> = (s: Step<T>) => void;

/**
 * The only way an algorithm touches its data. Every operation both performs
 * the action and emits the matching step, so the stream can't drift from reality.
 */
export interface SortCtx<T> {
  readonly length: number;
  /** Read without emitting (reads aren't counted as operations). */
  get(i: number): T;
  compare(i: number, j: number): number;
  compareTo(i: number, value: T): number;
  /** Compare two held values (e.g. from an aux buffer); i/j are positions for the visualizer. */
  compareValues(a: T, b: T, i: number, j: number): number;
  swap(i: number, j: number): void;
  set(i: number, value: T): void;
  /** Integer key for non-comparison sorts (counting, radix). */
  key(value: T): number;
  alloc(size: number): void;
  free(size: number): void;
  mark(i: number, tag: MarkTag): void;
  range(lo: number, hi: number): void;
  /** The pseudocode line the next steps come from (free when not tracing). */
  line(n: number): void;
}

function checkedKey<T>(key: KeyFn<T>, v: T): number {
  const k = key(v);
  if (!Number.isSafeInteger(k)) {
    throw new Error(`Key ${k} is not an integer; this algorithm needs integer keys`);
  }
  return k;
}

export function createCtx<T>(arr: T[], cmp: Comparator<T>, key: KeyFn<T>, emit: Sink<T>, onLine: (n: number) => void = () => {}): SortCtx<T> {
  return {
    line: onLine,
    length: arr.length,
    get: (i) => arr[i],
    compare(i, j) { emit({ type: 'compare', i, j }); return cmp(arr[i], arr[j]); },
    compareTo(i, v) { emit({ type: 'compareValue', i }); return cmp(arr[i], v); },
    compareValues(a, b, i, j) { emit({ type: 'compare', i, j }); return cmp(a, b); },
    swap(i, j) { emit({ type: 'swap', i, j }); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; },
    set(i, value) { emit({ type: 'write', i, value }); arr[i] = value; },
    key: (v) => checkedKey(key, v),
    alloc(size) { emit({ type: 'alloc', size }); },
    free(size) { emit({ type: 'free', size }); },
    mark(i, tag) { emit({ type: 'mark', i, tag }); },
    range(lo, hi) { emit({ type: 'range', lo, hi }); },
  };
}

/** Same API, zero emission overhead. Used for honest wall-clock timing. */
export function createRawCtx<T>(arr: T[], cmp: Comparator<T>, key: KeyFn<T>): SortCtx<T> {
  const noop = () => {};
  return {
    length: arr.length,
    get: (i) => arr[i],
    compare: (i, j) => cmp(arr[i], arr[j]),
    compareTo: (i, v) => cmp(arr[i], v),
    compareValues: (a, b) => cmp(a, b),
    swap(i, j) { const t = arr[i]; arr[i] = arr[j]; arr[j] = t; },
    set(i, value) { arr[i] = value; },
    key: (v) => checkedKey(key, v),
    alloc: noop, free: noop, mark: noop, range: noop, line: noop,
  };
}
