import { accumulate, emptyMetrics, type Metrics } from './Metrics';
import type { Step } from './Step';

export function applyStep<T>(arr: T[], s: Step<T>): void {
  if (s.type === 'swap') { const t = arr[s.i]; arr[s.i] = arr[s.j]; arr[s.j] = t; }
  else if (s.type === 'write') arr[s.i] = s.value;
}

export interface Frame<T> {
  cursor: number;           // number of steps applied
  values: readonly T[];     // array state after `cursor` steps (do not mutate)
  metrics: Metrics;         // cumulative metrics up to cursor
  last: Step<T> | undefined;
}

interface Snapshot<T> { cursor: number; values: T[]; metrics: Metrics }

/**
 * Random access into a step stream: state at step K = nearest checkpoint + replay.
 * Checkpoint spacing adapts so total snapshot memory stays within `budget` elements.
 */
export class Timeline<T> {
  readonly length: number;
  private readonly steps: Step<T>[];
  private readonly interval: number;
  private readonly checkpoints: Snapshot<T>[] = [];
  private cache: Snapshot<T> | null = null;

  constructor(initial: readonly T[], steps: Step<T>[], budget = 4_000_000) {
    this.steps = steps;
    this.length = steps.length;
    const n = Math.max(1, initial.length);
    this.interval = Math.max(64, Math.ceil((steps.length * n) / budget));

    const values = initial.slice();
    const metrics = emptyMetrics();
    for (let k = 0; k < steps.length; k++) {
      if (k % this.interval === 0) this.checkpoints.push({ cursor: k, values: values.slice(), metrics: { ...metrics } });
      applyStep(values, steps[k]);
      accumulate(metrics, steps[k]);
    }
    if (this.checkpoints.length === 0) this.checkpoints.push({ cursor: 0, values, metrics });
  }

  frameAt(target: number): Frame<T> {
    const cursor = Math.max(0, Math.min(this.length, Math.floor(target)));
    let snap = this.cache;
    // Reuse the cached state if we're moving forward a short distance; otherwise restore a checkpoint.
    if (!snap || cursor < snap.cursor || cursor - snap.cursor > this.interval) {
      const c = Math.min(Math.floor(cursor / this.interval), this.checkpoints.length - 1);
      const cp = this.checkpoints[c];
      snap = { cursor: cp.cursor, values: cp.values.slice(), metrics: { ...cp.metrics } };
    }
    for (let k = snap.cursor; k < cursor; k++) {
      applyStep(snap.values, this.steps[k]);
      accumulate(snap.metrics, this.steps[k]);
    }
    snap.cursor = cursor;
    this.cache = snap;
    return { cursor, values: snap.values, metrics: { ...snap.metrics }, last: cursor > 0 ? this.steps[cursor - 1] : undefined };
  }
}
