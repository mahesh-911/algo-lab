import { mulberry32 } from '../generators';

/**
 * Plain, uninstrumented implementations for honest timing and exact operation counts at sizes far beyond
 * what the step-by-step view can show. Each returns its result so tests can check them against each other.
 */

// ---------- Big numbers: digit arrays, least significant digit first ----------
export type Digits = number[];
export const toDigits = (s: string): Digits => [...s].reverse().map(Number);
export const fromDigits = (d: Digits): string => { const s = trim(d).slice().reverse().join(''); return s || '0'; };
const trim = (d: Digits) => { let n = d.length; while (n > 1 && d[n - 1] === 0) n--; return d.slice(0, n); };

export function schoolbook(a: Digits, b: Digits, count = { muls: 0 }): Digits {
  const out = new Array<number>(a.length + b.length).fill(0);
  for (let i = 0; i < a.length; i++) {
    let carry = 0;
    for (let j = 0; j < b.length; j++) { count.muls++; const t = out[i + j] + a[i] * b[j] + carry; out[i + j] = t % 10; carry = Math.floor(t / 10); }
    for (let k = i + b.length; carry; k++) { const t = out[k] + carry; out[k] = t % 10; carry = Math.floor(t / 10); }
  }
  return trim(out);
}
const addD = (a: Digits, b: Digits): Digits => {
  const out: Digits = []; let carry = 0;
  for (let i = 0; i < Math.max(a.length, b.length) || carry; i++) { const t = (a[i] ?? 0) + (b[i] ?? 0) + carry; out.push(t % 10); carry = t >= 10 ? 1 : 0; }
  return out;
};
const subD = (a: Digits, b: Digits): Digits => { // a ≥ b
  const out: Digits = []; let borrow = 0;
  for (let i = 0; i < a.length; i++) { let t = a[i] - (b[i] ?? 0) - borrow; borrow = t < 0 ? 1 : 0; if (t < 0) t += 10; out.push(t); }
  return trim(out);
};
const shift = (a: Digits, k: number): Digits => (a.length === 1 && a[0] === 0 ? a : [...new Array<number>(k).fill(0), ...a]);

/** Karatsuba with a cutoff: below `cutoff` digits, long multiplication is faster in practice. */
export function karatsubaDigits(a: Digits, b: Digits, cutoff: number, count = { muls: 0 }): Digits {
  const n = Math.max(a.length, b.length);
  if (n <= cutoff) return schoolbook(a, b, count);
  const m = Math.floor(n / 2);
  const lo = (d: Digits) => trim(d.slice(0, m).length ? d.slice(0, m) : [0]), hi = (d: Digits) => trim(d.length > m ? d.slice(m) : [0]);
  const a0 = lo(a), a1 = hi(a), b0 = lo(b), b1 = hi(b);
  const z2 = karatsubaDigits(a1, b1, cutoff, count), z0 = karatsubaDigits(a0, b0, cutoff, count);
  const z1 = subD(subD(karatsubaDigits(addD(a1, a0), addD(b1, b0), cutoff, count), z2), z0);
  return trim(addD(addD(shift(z2, 2 * m), shift(z1, m)), z0));
}

// ---------- Matrices: n × n, row-major Float64Array ----------
export function matNaive(a: Float64Array, b: Float64Array, n: number): Float64Array {
  const c = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { let s = 0; for (let k = 0; k < n; k++) s += a[i * n + k] * b[k * n + j]; c[i * n + j] = s; }
  return c;
}
/** Same n³ multiplications as naive, but in tiles that stay in the CPU cache, and with a cache-friendly loop order. */
export function matBlocked(a: Float64Array, b: Float64Array, n: number, tile = 32): Float64Array {
  const c = new Float64Array(n * n);
  for (let ii = 0; ii < n; ii += tile) for (let kk = 0; kk < n; kk += tile) for (let jj = 0; jj < n; jj += tile) {
    const iMax = Math.min(ii + tile, n), kMax = Math.min(kk + tile, n), jMax = Math.min(jj + tile, n);
    for (let i = ii; i < iMax; i++) for (let k = kk; k < kMax; k++) {
      const aik = a[i * n + k], row = k * n, out = i * n;
      for (let j = jj; j < jMax; j++) c[out + j] += aik * b[row + j];
    }
  }
  return c;
}
/** Strassen down to `cutoff`, then the blocked multiply. n must be a power of 2. */
export function matStrassen(a: Float64Array, b: Float64Array, n: number, cutoff = 64): Float64Array {
  if (n <= cutoff) return matBlocked(a, b, n);
  const h = n / 2, q = (m: Float64Array, qi: number, qj: number) => {
    const out = new Float64Array(h * h);
    for (let i = 0; i < h; i++) out.set(m.subarray((i + qi * h) * n + qj * h, (i + qi * h) * n + qj * h + h), i * h);
    return out;
  };
  const add = (x: Float64Array, y: Float64Array) => { const o = new Float64Array(x.length); for (let i = 0; i < x.length; i++) o[i] = x[i] + y[i]; return o; };
  const sub = (x: Float64Array, y: Float64Array) => { const o = new Float64Array(x.length); for (let i = 0; i < x.length; i++) o[i] = x[i] - y[i]; return o; };
  const [a11, a12, a21, a22] = [q(a, 0, 0), q(a, 0, 1), q(a, 1, 0), q(a, 1, 1)];
  const [b11, b12, b21, b22] = [q(b, 0, 0), q(b, 0, 1), q(b, 1, 0), q(b, 1, 1)];
  const m1 = matStrassen(add(a11, a22), add(b11, b22), h, cutoff), m2 = matStrassen(add(a21, a22), b11, h, cutoff);
  const m3 = matStrassen(a11, sub(b12, b22), h, cutoff), m4 = matStrassen(a22, sub(b21, b11), h, cutoff);
  const m5 = matStrassen(add(a11, a12), b22, h, cutoff), m6 = matStrassen(sub(a21, a11), add(b11, b12), h, cutoff);
  const m7 = matStrassen(sub(a12, a22), add(b21, b22), h, cutoff);
  const c = new Float64Array(n * n);
  for (let i = 0; i < h; i++) for (let j = 0; j < h; j++) {
    const k = i * h + j;
    c[i * n + j] = m1[k] + m4[k] - m5[k] + m7[k];
    c[i * n + j + h] = m3[k] + m5[k];
    c[(i + h) * n + j] = m2[k] + m4[k];
    c[(i + h) * n + j + h] = m1[k] - m2[k] + m3[k] + m6[k];
  }
  return c;
}
/** Scalar multiplications: naive n³; Strassen 7 products per level until the cutoff. */
export const naiveMuls = (n: number) => n ** 3;
export const strassenMuls = (n: number, cutoff: number): number => (n <= cutoff ? n ** 3 : 7 * strassenMuls(n / 2, cutoff));

// ---------- Closest pair ----------
export function closestBrute(xs: ArrayLike<number>, ys: ArrayLike<number>, count = { dists: 0 }) {
  let best = Infinity;
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) { count.dists++; const d = Math.hypot(xs[i] - xs[j], ys[i] - ys[j]); if (d < best) best = d; }
  return best;
}
export function closestDC(xs: ArrayLike<number>, ys: ArrayLike<number>, count = { dists: 0 }) {
  const order = Array.from({ length: xs.length }, (_, i) => i).sort((i, j) => xs[i] - xs[j]);
  let best = Infinity;
  const solve = (lo: number, hi: number): number[] => {
    if (hi - lo <= 3) {
      for (let a = lo; a < hi; a++) for (let b = a + 1; b < hi; b++) { count.dists++; best = Math.min(best, Math.hypot(xs[order[a]] - xs[order[b]], ys[order[a]] - ys[order[b]])); }
      return order.slice(lo, hi).sort((i, j) => ys[i] - ys[j]);
    }
    const mid = (lo + hi) >> 1, midX = xs[order[mid]];
    const l = solve(lo, mid), r = solve(mid, hi), byY: number[] = [];
    for (let i = 0, j = 0; i < l.length || j < r.length;) byY.push(j >= r.length || (i < l.length && ys[l[i]] <= ys[r[j]]) ? l[i++] : r[j++]);
    const strip = byY.filter((p) => Math.abs(xs[p] - midX) < best);
    for (let a = 0; a < strip.length; a++) for (let b = a + 1; b < strip.length && ys[strip[b]] - ys[strip[a]] < best; b++) {
      count.dists++; best = Math.min(best, Math.hypot(xs[strip[a]] - xs[strip[b]], ys[strip[a]] - ys[strip[b]]));
    }
    return byY;
  };
  if (xs.length >= 2) solve(0, xs.length);
  return best;
}

// ---------- The benchmark tables ----------
export interface BenchRow { size: number; cells: { label: string; ms: number; ops: number }[] }
export interface Crossover { what: string; size: number | null }
export interface BenchResult { kind: 'numbers' | 'matrices' | 'points'; sizeLabel: string; opsLabel: string; rows: BenchRow[]; crossovers: Crossover[]; note: string }

/** Warm up once, then repeat until the total is measurable; returns the average per run. */
const time = <T>(f: () => T): { ms: number; value: T } => {
  let value = f();
  let reps = 0, total = 0;
  while (total < 40 && reps < 200) { const t0 = performance.now(); value = f(); total += performance.now() - t0; reps++; if (total > 400) break; }
  return { ms: total / reps, value };
};
/**
 * The size from which `fast` beats `slow` at that size and every larger one (null if it never settles).
 * Times must win by 10%, so timer noise on tiny runs can't make a crossover up.
 */
const crossover = (rows: BenchRow[], key: 'ms' | 'ops', fast: number, slow: number): number | null => {
  const margin = key === 'ms' ? 0.9 : 1;
  let from: number | null = null;
  for (const r of rows) {
    if (r.cells[fast][key] < margin * r.cells[slow][key]) from ??= r.size;
    else from = null;
  }
  return from;
};

export function benchNumbers(seed = 1): BenchResult {
  const rng = mulberry32(seed), rows: BenchRow[] = [];
  for (const n of [16, 32, 64, 128, 256, 512, 1024, 2048]) {
    const a = Array.from({ length: n }, (_, i) => (i === n - 1 ? 1 + Math.floor(rng() * 9) : Math.floor(rng() * 10)));
    const b = Array.from({ length: n }, (_, i) => (i === n - 1 ? 1 + Math.floor(rng() * 9) : Math.floor(rng() * 10)));
    const c1 = { muls: 0 }, c2 = { muls: 0 }, c3 = { muls: 0 };
    schoolbook(a, b, c1); karatsubaDigits(a, b, 1, c2); karatsubaDigits(a, b, 32, c3);
    rows.push({ size: n, cells: [
      { label: 'Long multiplication', ms: time(() => schoolbook(a, b)).ms, ops: c1.muls },
      { label: 'Karatsuba (to 1 digit)', ms: time(() => karatsubaDigits(a, b, 1)).ms, ops: c2.muls },
      { label: 'Karatsuba (long mult. below 32 digits)', ms: time(() => karatsubaDigits(a, b, 32)).ms, ops: c3.muls },
    ] });
  }
  return {
    kind: 'numbers', sizeLabel: 'digits', opsLabel: 'digit products', rows,
    crossovers: [
      { what: 'Karatsuba needs fewer digit products', size: crossover(rows, 'ops', 1, 0) },
      { what: 'Karatsuba with a cutoff is faster than long multiplication', size: crossover(rows, 'ms', 2, 0) },
      { what: 'Karatsuba all the way down is faster than long multiplication', size: crossover(rows, 'ms', 1, 0) },
    ],
    note: 'Pure Karatsuba makes fewer digit products almost at once, but each level adds copies and additions, so real libraries switch to it only above a cutoff (GMP: a few dozen machine words).',
  };
}

export function benchMatrices(seed = 1): BenchResult {
  const rng = mulberry32(seed), rows: BenchRow[] = [], cutoff = 64;
  for (const n of [16, 32, 64, 128, 256, 512]) {
    const a = Float64Array.from({ length: n * n }, () => rng() * 2 - 1), b = Float64Array.from({ length: n * n }, () => rng() * 2 - 1);
    rows.push({ size: n, cells: [
      { label: 'Naive (i, j, k)', ms: time(() => matNaive(a, b, n)).ms, ops: naiveMuls(n) },
      { label: 'Blocked (32×32 tiles)', ms: time(() => matBlocked(a, b, n)).ms, ops: naiveMuls(n) },
      { label: `Strassen (blocked below ${cutoff})`, ms: time(() => matStrassen(a, b, n, cutoff)).ms, ops: strassenMuls(n, cutoff) },
    ] });
  }
  return {
    kind: 'matrices', sizeLabel: 'n', opsLabel: 'scalar multiplications', rows,
    crossovers: [
      { what: 'Strassen needs fewer multiplications', size: crossover(rows, 'ops', 2, 0) },
      { what: 'Strassen is faster than naive', size: crossover(rows, 'ms', 2, 0) },
      { what: 'Strassen is faster than blocked', size: crossover(rows, 'ms', 2, 1) },
      { what: 'Blocked is faster than naive', size: crossover(rows, 'ms', 1, 0) },
    ],
    note: 'Blocking keeps the same n³ multiplications but reuses data while it is in the CPU cache; in compiled languages that is often the bigger win, in JavaScript the gain is smaller and varies by machine. Strassen saves multiplications early, but its extra additions and copies only pay off for large matrices, and it is less numerically stable, so BLAS libraries rarely use it.',
  };
}

export function benchPoints(seed = 1): BenchResult {
  const rng = mulberry32(seed), rows: BenchRow[] = [];
  for (const n of [10, 30, 100, 500, 1000, 2000, 5000]) {
    const xs = Float64Array.from({ length: n }, () => rng() * 1000), ys = Float64Array.from({ length: n }, () => rng() * 1000);
    const c1 = { dists: 0 }, c2 = { dists: 0 };
    closestBrute(xs, ys, c1); closestDC(xs, ys, c2);
    rows.push({ size: n, cells: [
      { label: 'Brute force (every pair)', ms: time(() => closestBrute(xs, ys)).ms, ops: c1.dists },
      { label: 'Divide and conquer', ms: time(() => closestDC(xs, ys)).ms, ops: c2.dists },
    ] });
  }
  return {
    kind: 'points', sizeLabel: 'points', opsLabel: 'distances computed', rows,
    crossovers: [
      { what: 'Divide and conquer computes fewer distances', size: crossover(rows, 'ops', 1, 0) },
      { what: 'Divide and conquer is faster', size: crossover(rows, 'ms', 1, 0) },
    ],
    note: 'Brute force computes n(n−1)/2 distances. Divide and conquer computes a few per point per level: the strip check never looks at more than 7 neighbours.',
  };
}
