import { emptyMetrics, type Metrics } from './Metrics';
import type { Step } from './Step';
import type { StepTape } from './StepTape';

/** Apply one object-form step to an array (used by tests and the reference replay). */
export function applyStep<T>(arr: T[], s: Step<T>): void {
  if (s.type === 'swap') { const t = arr[s.i]; arr[s.i] = arr[s.j]; arr[s.j] = t; }
  else if (s.type === 'write') arr[s.i] = s.value;
}

export interface Frame {
  cursor: number;              // number of steps applied
  values: ArrayLike<number>;   // array state after `cursor` steps (do not mutate)
  metrics: Metrics;            // cumulative metrics up to cursor
  last: Step<number> | undefined;
  line: number;                // pseudocode line of the last step (−1 = none)
}

const METRIC_KEYS = ['steps', 'comparisons', 'swaps', 'writes', 'auxCurrent', 'auxPeak'] as const;
const M = METRIC_KEYS.length;

/**
 * Checkpoints in flat typed arrays: checkpoint c covers step c*interval, its array state is
 * values[c*n .. (c+1)*n) and its metrics are metrics[c*M .. (c+1)*M).
 * Built in the worker and transferred, so the UI thread never replays the whole run.
 */
export interface Checkpoints { n: number; interval: number; count: number; values: Float64Array; metrics: Float64Array }

export function buildCheckpoints(initial: ArrayLike<number>, tape: StepTape, budget = 4_000_000): Checkpoints {
  const n = initial.length;
  const interval = Math.max(64, Math.ceil((tape.length * Math.max(1, n)) / budget));
  const count = Math.floor(tape.length / interval) + 1;
  const out: Checkpoints = { n, interval, count, values: new Float64Array(count * n), metrics: new Float64Array(count * M) };
  const values = Float64Array.from(initial);
  const m = emptyMetrics();
  for (let k = 0; k <= tape.length; k++) {
    if (k % interval === 0) {
      const c = k / interval;
      out.values.set(values, c * n);
      METRIC_KEYS.forEach((key, i) => { out.metrics[c * M + i] = m[key]; });
    }
    if (k < tape.length) { tape.apply(values, k); tape.accumulate(m, k); }
  }
  return out;
}

interface Snapshot { cursor: number; values: Float64Array; metrics: Metrics }

/** Random access into a step tape: state at step K = nearest checkpoint + short replay. */
export class Timeline {
  readonly length: number;
  private cache: Snapshot | null = null;

  constructor(private readonly tape: StepTape, private readonly cp: Checkpoints) {
    this.length = tape.length;
  }

  /** Convenience for tests and small runs: build checkpoints on the current thread. */
  static build(initial: ArrayLike<number>, tape: StepTape, budget?: number): Timeline {
    return new Timeline(tape, buildCheckpoints(initial, tape, budget));
  }

  private restore(c: number): Snapshot {
    const { n, interval, values, metrics } = this.cp;
    const m = emptyMetrics();
    METRIC_KEYS.forEach((key, i) => { m[key] = metrics[c * M + i]; });
    return { cursor: c * interval, values: values.slice(c * n, (c + 1) * n), metrics: m };
  }

  frameAt(target: number): Frame {
    const cursor = Math.max(0, Math.min(this.length, Math.floor(target)));
    let snap = this.cache;
    // Reuse the cached state if moving forward a short distance; otherwise restore a checkpoint.
    if (!snap || cursor < snap.cursor || cursor - snap.cursor > this.cp.interval) {
      snap = this.restore(Math.min(Math.floor(cursor / this.cp.interval), this.cp.count - 1));
    }
    for (let k = snap.cursor; k < cursor; k++) {
      this.tape.apply(snap.values, k);
      this.tape.accumulate(snap.metrics, k);
    }
    snap.cursor = cursor;
    this.cache = snap;
    return { cursor, values: snap.values, metrics: { ...snap.metrics }, last: cursor > 0 ? this.tape.get(cursor - 1) : undefined, line: this.tape.lineAt(cursor - 1) };
  }
}
