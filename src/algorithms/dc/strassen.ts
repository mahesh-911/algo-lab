import { pseudo } from '../../pseudocode/pseudo';
import type { DCAlgorithm } from '../dcTypes';

const { code, L } = pseudo({
  _fn: 'function S(A, B)   // n × n, n a power of 2',
  enter: '  start a call on an n × n product',
  base: '  if n ≤ leaf: multiply directly   // n³ multiplications',
  split: '  split A and B into four n/2 × n/2 quadrants',
  sums: '  form 10 sums and differences of quadrants (S₁ … S₁₀)',
  _m: '  M₁ … M₇ ← seven recursive products of those sums',
  combine: '  C₁₁ ← M₁+M₄−M₅+M₇; C₁₂ ← M₃+M₅; C₂₁ ← M₂+M₄; C₂₂ ← M₁−M₂+M₃+M₆',
  leave: '  return C',
});

type Mat = Float64Array;
const quad = (m: Mat, n: number, qi: number, qj: number): Mat => {
  const h = n / 2, out = new Float64Array(h * h);
  for (let i = 0; i < h; i++) for (let j = 0; j < h; j++) out[i * h + j] = m[(i + qi * h) * n + j + qj * h];
  return out;
};
const add = (a: Mat, b: Mat, sign = 1): Mat => a.map((v, i) => v + sign * b[i]);
const naive = (a: Mat, b: Mat, n: number): Mat => {
  const c = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { const aik = a[i * n + k]; for (let j = 0; j < n; j++) c[i * n + j] += aik * b[k * n + j]; }
  return c;
};
const fmt = (m: Mat, n: number) => (n <= 2 ? `[${Array.from(m).join(' ')}]` : `${n}×${n}`);

const ROLES = ['M₁ = (A₁₁+A₂₂)(B₁₁+B₂₂)', 'M₂ = (A₂₁+A₂₂)B₁₁', 'M₃ = A₁₁(B₁₂−B₂₂)', 'M₄ = A₂₂(B₂₁−B₁₁)', 'M₅ = (A₁₁+A₁₂)B₂₂', 'M₆ = (A₂₁−A₁₁)(B₁₁+B₁₂)', 'M₇ = (A₁₂−A₂₂)(B₂₁+B₂₂)'];

export const strassen: DCAlgorithm<'matrices'> = {
  id: 'strassen', name: 'Strassen matrix multiplication', kind: 'matrices',
  purpose: 'Multiplies matrices with seven half-size products instead of eight, paying with extra additions. Wins only above a crossover size.',
  recurrence: ['T(n) = 7·T(n/2) + O(n²)', 'Master theorem: n^log₂7 ≈ n^2.807', 'Naive: n³ multiplications'],
  complexity: { time: 'O(n^2.807)', naive: 'O(n³)', space: 'O(n²)' },
  pseudocode: code,
  run(ctx, { n, a, b, leaf }) {
    const keep = n <= 8; // store operands for drawing only while they are small
    const S = (A: Mat, B: Mat, size: number, role: string): Mat => {
      ctx.line(L.enter);
      const id = ctx.enter(size, `${size}×${size}`, role);
      let C: Mat;
      if (size <= leaf) {
        ctx.line(L.base);
        ctx.base(id, size ** 3);
        C = naive(A, B, size);
      } else {
        const h = size / 2;
        ctx.line(L.split);
        ctx.split(id, h);
        const [A11, A12, A21, A22] = [quad(A, size, 0, 0), quad(A, size, 0, 1), quad(A, size, 1, 0), quad(A, size, 1, 1)];
        const [B11, B12, B21, B22] = [quad(B, size, 0, 0), quad(B, size, 0, 1), quad(B, size, 1, 0), quad(B, size, 1, 1)];
        ctx.line(L.sums);
        ctx.sums(id, 10 * h * h);
        const M = [
          S(add(A11, A22), add(B11, B22), h, ROLES[0]), S(add(A21, A22), B11, h, ROLES[1]), S(A11, add(B12, B22, -1), h, ROLES[2]),
          S(A22, add(B21, B11, -1), h, ROLES[3]), S(add(A11, A12), B22, h, ROLES[4]), S(add(A21, A11, -1), add(B11, B12), h, ROLES[5]),
          S(add(A12, A22, -1), add(B21, B22), h, ROLES[6]),
        ];
        ctx.line(L.combine);
        ctx.combine(id, 8 * h * h);
        const C11 = add(add(M[0], M[3]), add(M[6], M[4], -1)), C12 = add(M[2], M[4]), C21 = add(M[1], M[3]);
        const C22 = add(add(M[0], M[1], -1), add(M[2], M[5]));
        C = new Float64Array(size * size);
        for (let i = 0; i < h; i++) for (let j = 0; j < h; j++) {
          C[i * size + j] = C11[i * h + j]; C[i * size + j + h] = C12[i * h + j];
          C[(i + h) * size + j] = C21[i * h + j]; C[(i + h) * size + j + h] = C22[i * h + j];
        }
      }
      ctx.line(L.leave);
      ctx.leave(id, fmt(C, size), keep ? { matrices: { a: Array.from(A), b: Array.from(B), c: Array.from(C), n: size } } : undefined);
      return C;
    };
    return Array.from(S(Float64Array.from(a), Float64Array.from(b), n, 'A × B')).join(',');
  },
};

export { naive as naiveMultiply };
