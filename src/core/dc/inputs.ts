import { mulberry32, type Rng } from '../generators';
import { MAX_DIGITS, MAX_POINTS, type MatricesInput, type NumbersInput, type PointsInput } from './types';

const randInt = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
const digitString = (rng: Rng, n: number) => String(randInt(rng, 1, 9)) + Array.from({ length: n - 1 }, () => randInt(rng, 0, 9)).join('');

export interface Gen<T> { id: string; name: string; note: string; generate(size: number, rng: Rng): T }

// ---- Big numbers ----
export const NUMBER_GENERATORS: Gen<NumbersInput>[] = [
  { id: 'random', name: 'Random n-digit numbers', note: 'Two random numbers with the same number of digits.', generate: (n, rng) => ({ kind: 'numbers', x: digitString(rng, n), y: digitString(rng, n) }) },
  { id: 'nines', name: '99…9 × 99…9', note: 'All nines: the sums x₁ + x₀ carry into an extra digit.', generate: (n) => ({ kind: 'numbers', x: '9'.repeat(n), y: '9'.repeat(n) }) },
  { id: 'uneven', name: 'n digits × n/2 digits', note: 'Different lengths: the short number splits into a zero high part.', generate: (n, rng) => ({ kind: 'numbers', x: digitString(rng, n), y: digitString(rng, Math.max(1, Math.floor(n / 2))) }) },
];
export const generateNumbers = (id: string, n: number, seed: number) =>
  pick(NUMBER_GENERATORS, id).generate(clamp(n, 1, MAX_DIGITS), mulberry32(seed));

export function parseNumberPair(text: string): { ok: true; input: NumbersInput } | { ok: false; error: string } {
  const parts = text.trim().split(/[\s,×x*]+/).filter(Boolean);
  if (parts.length !== 2) return { ok: false, error: 'Type two whole numbers, e.g. "1234 5678" or "1234 × 5678".' };
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return { ok: false, error: `"${p}" isn't a non-negative whole number.` };
    if (p.length > MAX_DIGITS) return { ok: false, error: `"${p.slice(0, 10)}…" has ${p.length} digits; the limit is ${MAX_DIGITS}.` };
  }
  const strip = (p: string) => p.replace(/^0+(?=\d)/, '');
  return { ok: true, input: { kind: 'numbers', x: strip(parts[0]), y: strip(parts[1]) } };
}

// ---- Matrices ----
export const MATRIX_SIZES = [2, 4, 8, 16];
export const LEAF_SIZES = [1, 2, 4];
const matrix = (n: number, f: (i: number, j: number) => number) => Array.from({ length: n * n }, (_, k) => f(Math.floor(k / n), k % n));
export const MATRIX_GENERATORS: Gen<Omit<MatricesInput, 'leaf'>>[] = [
  { id: 'digits', name: 'Random digits 0–9', note: 'Small numbers, easy to check by hand.', generate: (n, rng) => ({ kind: 'matrices', n, a: matrix(n, () => randInt(rng, 0, 9)), b: matrix(n, () => randInt(rng, 0, 9)) }) },
  { id: 'signed', name: 'Random −5…5', note: 'Negative entries: the subtractions in M₃, M₄, M₆, M₇ matter.', generate: (n, rng) => ({ kind: 'matrices', n, a: matrix(n, () => randInt(rng, -5, 5)), b: matrix(n, () => randInt(rng, -5, 5)) }) },
  { id: 'identity', name: 'A × identity', note: 'B is the identity, so the answer is A itself.', generate: (n, rng) => ({ kind: 'matrices', n, a: matrix(n, () => randInt(rng, 0, 9)), b: matrix(n, (i, j) => (i === j ? 1 : 0)) }) },
];
export function generateMatrices(id: string, n: number, leaf: number, seed: number): MatricesInput {
  const size = MATRIX_SIZES.includes(n) ? n : 4;
  return { ...pick(MATRIX_GENERATORS, id).generate(size, mulberry32(seed)), leaf: LEAF_SIZES.includes(leaf) ? leaf : 1 };
}

// ---- Points ----
export const POINT_GENERATORS: Gen<PointsInput>[] = [
  { id: 'uniform', name: 'Uniform', note: 'Points spread evenly over the square.', generate: (n, rng) => points(n, () => [rng() * 1000, rng() * 1000]) },
  {
    id: 'clusters', name: 'Clusters', note: 'Tight groups: the closest pair is inside a cluster.',
    generate: (n, rng) => {
      const centres = Array.from({ length: Math.max(2, Math.round(Math.sqrt(n) / 2)) }, () => [100 + rng() * 800, 100 + rng() * 800]);
      return points(n, () => { const [cx, cy] = centres[randInt(rng, 0, centres.length - 1)]; return [cx + (rng() - 0.5) * 120, cy + (rng() - 0.5) * 120]; });
    },
  },
  {
    id: 'column', name: 'Narrow column', note: 'Almost the same x: most points land in the strip, yet each still checks at most 7 others.',
    generate: (n, rng) => points(n, () => [480 + rng() * 40, rng() * 1000]),
  },
  {
    id: 'grid', name: 'Jittered grid', note: 'Nearly evenly spaced: many pairs are almost tied.',
    generate: (n, rng) => { const side = Math.ceil(Math.sqrt(n)), gap = 1000 / side; return points(n, (k) => [((k % side) + 0.5 + (rng() - 0.5) * 0.3) * gap, (Math.floor(k / side) + 0.5 + (rng() - 0.5) * 0.3) * gap]); },
  },
];
function points(n: number, f: (k: number) => number[]): PointsInput {
  const xs: number[] = [], ys: number[] = [];
  for (let k = 0; k < n; k++) { const [x, y] = f(k); xs.push(Math.round(x * 10) / 10); ys.push(Math.round(y * 10) / 10); }
  return { kind: 'points', xs, ys };
}
export const generatePoints = (id: string, n: number, seed: number) => pick(POINT_GENERATORS, id).generate(clamp(n, 2, MAX_POINTS), mulberry32(seed));

export function parsePoints(text: string): { ok: true; input: PointsInput } | { ok: false; error: string } {
  const xs: number[] = [], ys: number[] = [];
  const lines = text.split(/\n|;/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const nums = line.replace(/[()[\]]/g, ' ').split(/[\s,]+/).filter(Boolean).map(Number);
    if (nums.length !== 2 || nums.some((v) => !Number.isFinite(v))) return { ok: false, error: `Couldn't read "${line}" as a point. Write one point per line, like "120, 45".` };
    xs.push(nums[0]); ys.push(nums[1]);
  }
  if (xs.length < 2) return { ok: false, error: 'Give at least two points.' };
  if (xs.length > MAX_POINTS) return { ok: false, error: `That is ${xs.length} points; the limit is ${MAX_POINTS}.` };
  return { ok: true, input: { kind: 'points', xs, ys } };
}

function pick<T extends { id: string }>(list: readonly T[], id: string): T {
  const g = list.find((x) => x.id === id);
  if (!g) throw new Error(`Unknown input "${id}"`);
  return g;
}
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.floor(n)));
