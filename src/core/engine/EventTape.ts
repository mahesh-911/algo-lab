/**
 * Domain-agnostic step recording.
 *
 * A run's state is a fixed set of named Float64Arrays (e.g. graph: nodeState, dist, parent,
 * edgeState). Each step is an EVENT (what happened: a kind code + up to three ints and one
 * float, for display and metrics) plus the WRITES it made to state (array, index, new value).
 * Writes are absolute values, so state at step K = initial state + replay of writes.
 *
 * Everything lives in typed arrays: compact, and transferable from a worker without copying.
 */

export interface StateArraySpec { name: string; size: number; init: number }

export interface EventTapeData {
  length: number;                          // number of events
  kind: Uint8Array; a: Int32Array; b: Int32Array; c: Int32Array; v: Float64Array;
  line: Int16Array;                        // pseudocode line each event came from (−1 = none)
  writeStart: Uint32Array;                 // length + 1 offsets into the write columns
  wArr: Uint8Array; wIdx: Int32Array; wVal: Float64Array;
}

export interface EventView { kind: number; a: number; b: number; c: number; v: number; line: number }

export class StepLimitError extends Error {
  constructor(limit: number) {
    super(`This run needs more than ${limit.toLocaleString()} steps, which is too many to visualize. Use a smaller input.`);
    this.name = 'StepLimitError';
  }
}

export function initialState(specs: readonly StateArraySpec[]): Float64Array[] {
  return specs.map((s) => new Float64Array(s.size).fill(s.init));
}

function grow<T extends Uint8Array | Uint32Array | Int16Array | Int32Array | Float64Array>(arr: T, need: number): T {
  if (need <= arr.length) return arr;
  let cap = arr.length * 2;
  while (cap < need) cap *= 2;
  const next = new (arr.constructor as { new (n: number): T })(cap);
  next.set(arr);
  return next;
}

/**
 * Holds the live state and (optionally) records every event and write.
 * With `record: false` it only maintains state: used for honest timing runs.
 */
export class Recorder {
  readonly state: Float64Array[];
  private n = 0;
  private w = 0;
  private kind = new Uint8Array(256);
  private a = new Int32Array(256);
  private b = new Int32Array(256);
  private c = new Int32Array(256);
  private v = new Float64Array(256);
  private ln = new Int16Array(256);
  private cur = -1;
  private writeStart = new Uint32Array(257);
  private wArr = new Uint8Array(512);
  private wIdx = new Int32Array(512);
  private wVal = new Float64Array(512);

  constructor(specs: readonly StateArraySpec[], private readonly record = true, private readonly maxEvents = 3_000_000,
    private readonly onEvent?: (kind: number) => void) {
    this.state = initialState(specs);
  }

  get length() { return this.n; }

  /** The pseudocode line the next events come from. Cheap enough to call when not recording. */
  line(n: number): void { this.cur = n; }

  event(kind: number, a = 0, b = 0, c = 0, v = 0): void {
    this.onEvent?.(kind);
    if (!this.record) return;
    if (this.n >= this.maxEvents) throw new StepLimitError(this.maxEvents);
    const k = this.n;
    if (k >= this.kind.length) {
      const need = k + 1;
      this.kind = grow(this.kind, need); this.a = grow(this.a, need); this.b = grow(this.b, need);
      this.c = grow(this.c, need); this.v = grow(this.v, need); this.ln = grow(this.ln, need);
    }
    // Checked separately: typed arrays silently ignore out-of-range writes, so every column must be sized on its own.
    if (k + 1 >= this.writeStart.length) this.writeStart = grow(this.writeStart, k + 2);
    this.kind[k] = kind; this.a[k] = a; this.b[k] = b; this.c[k] = c; this.v[k] = v; this.ln[k] = this.cur;
    this.writeStart[k] = this.w;
    this.n++;
  }

  /** Mutate state; the write belongs to the most recent event. */
  write(arr: number, idx: number, value: number): void {
    this.state[arr][idx] = value;
    if (!this.record) return;
    if (this.n === 0) throw new Error('write() before any event(): every state change must belong to an event');
    if (this.w >= this.wArr.length) {
      const need = this.w + 1;
      this.wArr = grow(this.wArr, need); this.wIdx = grow(this.wIdx, need); this.wVal = grow(this.wVal, need);
    }
    this.wArr[this.w] = arr; this.wIdx[this.w] = idx; this.wVal[this.w] = value;
    this.w++;
  }

  finish(): EventTapeData {
    const n = this.n, w = this.w;
    const writeStart = this.writeStart.slice(0, n + 1);
    writeStart[n] = w;
    return {
      length: n, kind: this.kind.slice(0, n), a: this.a.slice(0, n), b: this.b.slice(0, n), c: this.c.slice(0, n),
      v: this.v.slice(0, n), line: this.ln.slice(0, n), writeStart, wArr: this.wArr.slice(0, w), wIdx: this.wIdx.slice(0, w), wVal: this.wVal.slice(0, w),
    };
  }
}

export class EventTape {
  constructor(readonly data: EventTapeData) {}
  get length() { return this.data.length; }

  event(k: number): EventView {
    const d = this.data;
    return { kind: d.kind[k], a: d.a[k], b: d.b[k], c: d.c[k], v: d.v[k], line: d.line[k] };
  }

  /** Apply event k's writes to `state`. */
  apply(state: Float64Array[], k: number): void {
    const d = this.data;
    for (let i = d.writeStart[k], end = d.writeStart[k + 1]; i < end; i++) state[d.wArr[i]][d.wIdx[i]] = d.wVal[i];
  }

  buffers(): ArrayBuffer[] {
    const d = this.data;
    return [d.kind, d.a, d.b, d.c, d.v, d.line, d.writeStart, d.wArr, d.wIdx, d.wVal].map((x) => x.buffer as ArrayBuffer);
  }
}
