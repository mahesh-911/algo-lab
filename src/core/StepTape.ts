import type { Metrics } from './Metrics';
import type { MarkTag, Step } from './Step';

/**
 * Columnar, typed-array encoding of a numeric step stream.
 * ~17 bytes per step (vs ~50+ for objects), and the buffers can be
 * transferred from a worker to the UI thread without copying.
 */
const TYPES = ['compare', 'compareValue', 'swap', 'write', 'mark', 'range', 'alloc', 'free'] as const;
const TYPE_CODE: Record<Step<number>['type'], number> = Object.fromEntries(TYPES.map((t, i) => [t, i])) as never;
const TAGS: MarkTag[] = ['pivot'];

const SWAP = TYPE_CODE.swap, WRITE = TYPE_CODE.write, COMPARE = TYPE_CODE.compare,
  COMPARE_VALUE = TYPE_CODE.compareValue, ALLOC = TYPE_CODE.alloc, FREE = TYPE_CODE.free;

export interface TapeData { length: number; type: Uint8Array; a: Int32Array; b: Int32Array; value: Float64Array; line: Int16Array }

export class TapeWriter {
  private n = 0;
  private type = new Uint8Array(1024);
  private a = new Int32Array(1024);
  private b = new Int32Array(1024);
  private value = new Float64Array(1024);
  private line = new Int16Array(1024);

  get length() { return this.n; }

  push(s: Step<number>, line = -1): void {
    if (this.n === this.type.length) this.grow();
    const k = this.n++;
    this.type[k] = TYPE_CODE[s.type];
    this.line[k] = line;
    switch (s.type) {
      case 'compare': case 'swap': this.a[k] = s.i; this.b[k] = s.j; break;
      case 'compareValue': this.a[k] = s.i; break;
      case 'write': this.a[k] = s.i; this.value[k] = s.value; break;
      case 'mark': this.a[k] = s.i; this.b[k] = TAGS.indexOf(s.tag); break;
      case 'range': this.a[k] = s.lo; this.b[k] = s.hi; break;
      case 'alloc': case 'free': this.a[k] = s.size; break;
    }
  }

  private grow(): void {
    const cap = this.type.length * 2;
    const t = new Uint8Array(cap); t.set(this.type); this.type = t;
    const a = new Int32Array(cap); a.set(this.a); this.a = a;
    const b = new Int32Array(cap); b.set(this.b); this.b = b;
    const v = new Float64Array(cap); v.set(this.value); this.value = v;
    const l = new Int16Array(cap); l.set(this.line); this.line = l;
  }

  /** Trimmed copies, ready to transfer. */
  finish(): TapeData {
    const n = this.n;
    return { length: n, type: this.type.slice(0, n), a: this.a.slice(0, n), b: this.b.slice(0, n), value: this.value.slice(0, n), line: this.line.slice(0, n) };
  }
}

export class StepTape {
  constructor(readonly data: TapeData) {}

  get length() { return this.data.length; }

  get(k: number): Step<number> {
    const { type, a, b, value } = this.data;
    switch (TYPES[type[k]]) {
      case 'compare': return { type: 'compare', i: a[k], j: b[k] };
      case 'compareValue': return { type: 'compareValue', i: a[k] };
      case 'swap': return { type: 'swap', i: a[k], j: b[k] };
      case 'write': return { type: 'write', i: a[k], value: value[k] };
      case 'mark': return { type: 'mark', i: a[k], tag: TAGS[b[k]] };
      case 'range': return { type: 'range', lo: a[k], hi: b[k] };
      case 'alloc': return { type: 'alloc', size: a[k] };
      default: return { type: 'free', size: a[k] };
    }
  }

  /** The pseudocode line step k came from (−1 = none). */
  lineAt(k: number): number { return k >= 0 && k < this.data.length ? this.data.line[k] : -1; }

  /** Apply step k to `values` without allocating. */
  apply(values: Float64Array | number[], k: number): void {
    const t = this.data.type[k];
    if (t === SWAP) {
      const i = this.data.a[k], j = this.data.b[k];
      const tmp = values[i]; values[i] = values[j]; values[j] = tmp;
    } else if (t === WRITE) {
      values[this.data.a[k]] = this.data.value[k];
    }
  }

  /** Same result as Metrics.accumulate(m, get(k)), without allocating a Step object. */
  accumulate(m: Metrics, k: number): void {
    const t = this.data.type[k];
    m.steps++;
    if (t === COMPARE || t === COMPARE_VALUE) m.comparisons++;
    else if (t === SWAP) m.swaps++;
    else if (t === WRITE) m.writes++;
    else if (t === ALLOC) { m.auxCurrent += this.data.a[k]; if (m.auxCurrent > m.auxPeak) m.auxPeak = m.auxCurrent; }
    else if (t === FREE) m.auxCurrent -= this.data.a[k];
  }

  /** The underlying buffers, for postMessage transfer lists. */
  buffers(): ArrayBuffer[] {
    const d = this.data;
    return [d.type.buffer, d.a.buffer, d.b.buffer, d.value.buffer, d.line.buffer] as ArrayBuffer[];
  }
}
