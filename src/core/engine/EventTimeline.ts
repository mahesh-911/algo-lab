import type { EventTape, EventView } from './EventTape';

/**
 * Metrics are derived from events only: `counterOf[kind]` is the counter an event kind
 * increments, or -1 for none.
 */
export interface CounterSpec { names: readonly string[]; counterOf: Int8Array }

export interface EventFrame {
  cursor: number;
  state: readonly Float64Array[]; // do not mutate
  counters: Float64Array;
  event: EventView | undefined;   // the event that produced this frame
}

/** Flat checkpoints: checkpoint c holds every state array concatenated, and its counters. */
export interface EventCheckpoints { sizes: number[]; interval: number; count: number; state: Float64Array; counters: Float64Array }

export function countEvents(tape: EventTape, spec: CounterSpec, upTo = tape.length): Float64Array {
  const out = new Float64Array(spec.names.length);
  for (let k = 0; k < upTo; k++) { const c = spec.counterOf[tape.data.kind[k]]; if (c >= 0) out[c]++; }
  return out;
}

export function buildEventCheckpoints(initial: readonly Float64Array[], tape: EventTape, spec: CounterSpec, budget = 4_000_000): EventCheckpoints {
  const sizes = initial.map((s) => s.length);
  const total = sizes.reduce((x, y) => x + y, 0);
  const C = spec.names.length;
  const interval = Math.max(64, Math.ceil((tape.length * Math.max(1, total)) / budget));
  const count = Math.floor(tape.length / interval) + 1;
  const out: EventCheckpoints = { sizes, interval, count, state: new Float64Array(count * total), counters: new Float64Array(count * C) };
  const state = initial.map((s) => s.slice());
  const counters = new Float64Array(C);
  for (let k = 0; k <= tape.length; k++) {
    if (k % interval === 0) {
      const c = k / interval;
      let off = c * total;
      for (const s of state) { out.state.set(s, off); off += s.length; }
      out.counters.set(counters, c * C);
    }
    if (k < tape.length) {
      tape.apply(state, k);
      const ci = spec.counterOf[tape.data.kind[k]];
      if (ci >= 0) counters[ci]++;
    }
  }
  return out;
}

interface Snapshot { cursor: number; state: Float64Array[]; counters: Float64Array }

/** Random access to any step: nearest checkpoint + short forward replay. */
export class EventTimeline {
  readonly length: number;
  private cache: Snapshot | null = null;

  constructor(private readonly tape: EventTape, private readonly cp: EventCheckpoints, private readonly spec: CounterSpec) {
    this.length = tape.length;
  }

  private restore(c: number): Snapshot {
    const { sizes, interval, state, counters } = this.cp;
    const total = sizes.reduce((x, y) => x + y, 0);
    const C = this.spec.names.length;
    let off = c * total;
    const arrays = sizes.map((n) => { const s = state.slice(off, off + n); off += n; return s; });
    return { cursor: c * interval, state: arrays, counters: counters.slice(c * C, (c + 1) * C) };
  }

  frameAt(target: number): EventFrame {
    const cursor = Math.max(0, Math.min(this.length, Math.floor(target)));
    let snap = this.cache;
    if (!snap || cursor < snap.cursor || cursor - snap.cursor > this.cp.interval) {
      snap = this.restore(Math.min(Math.floor(cursor / this.cp.interval), this.cp.count - 1));
    }
    for (let k = snap.cursor; k < cursor; k++) {
      this.tape.apply(snap.state, k);
      const ci = this.spec.counterOf[this.tape.data.kind[k]];
      if (ci >= 0) snap.counters[ci]++;
    }
    snap.cursor = cursor;
    this.cache = snap;
    return { cursor, state: snap.state, counters: snap.counters.slice(), event: cursor > 0 ? this.tape.event(cursor - 1) : undefined };
  }
}
