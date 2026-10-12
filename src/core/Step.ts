/**
 * Steps are plain data. Everything (rendering, metrics, replay, benchmarks,
 * future "diff two runs") is derived from the step stream.
 *
 * Index-based steps refer to positions in the array being sorted.
 * Only `swap` and `write` mutate state; everything else is informational.
 */
export type MarkTag = 'pivot';

export type SortStep<T> =
  | { type: 'compare'; i: number; j: number }
  | { type: 'compareValue'; i: number } // arr[i] vs a held value (pivot, insertion key)
  | { type: 'swap'; i: number; j: number }
  | { type: 'write'; i: number; value: T }
  | { type: 'mark'; i: number; tag: MarkTag }
  | { type: 'range'; lo: number; hi: number } // active sub-range [lo, hi)
  | { type: 'alloc'; size: number } // auxiliary elements allocated
  | { type: 'free'; size: number };

// Later, without touching sorting:
// export type GraphStep =
//   | { type: 'visitNode'; id: string }
//   | { type: 'relaxEdge'; from: string; to: string; weight: number };
// export type Step<T> = SortStep<T> | GraphStep | DPStep;
export type Step<T> = SortStep<T>;

export function isMutating<T>(s: Step<T>): boolean {
  return s.type === 'swap' || s.type === 'write';
}

export function describeStep<T>(s: Step<T> | undefined): string {
  if (!s) return 'Start';
  switch (s.type) {
    case 'compare': return `Compare [${s.i}] and [${s.j}]`;
    case 'compareValue': return `Compare [${s.i}] with held value`;
    case 'swap': return `Swap [${s.i}] and [${s.j}]`;
    case 'write': return `Write ${String(s.value)} to [${s.i}]`;
    case 'mark': return `Mark [${s.i}] as ${s.tag}`;
    case 'range': return `Work on range [${s.lo}, ${s.hi})`;
    case 'alloc': return `Allocate ${s.size} aux elements`;
    case 'free': return `Free ${s.size} aux elements`;
  }
}
