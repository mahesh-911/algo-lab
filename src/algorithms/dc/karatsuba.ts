import { pseudo } from '../../pseudocode/pseudo';
import type { DCAlgorithm } from '../dcTypes';

const { code, L } = pseudo({
  _fn: 'function K(x, y)',
  enter: '  start a call on x × y',
  base: '  if x and y have one digit: return x · y   // a single-digit multiplication',
  split: '  m ← ⌊max(digits) / 2⌋; split x = x₁·10ᵐ + x₀ and y = y₁·10ᵐ + y₀',
  sums: '  add x₁ + x₀ and y₁ + y₀',
  _z2: '  z₂ ← K(x₁, y₁)',
  _z0: '  z₀ ← K(x₀, y₀)',
  _z1: '  z₁ ← K(x₁ + x₀, y₁ + y₀) − z₂ − z₀   // three products, not four',
  combine: '  return z₂·10²ᵐ + z₁·10ᵐ + z₀   // shifts and additions only',
  leave: '  return to the caller',
});

const digits = (v: bigint) => v.toString().length;
const short = (v: bigint) => { const s = v.toString(); return s.length > 12 ? `${s.slice(0, 5)}…${s.slice(-4)}` : s; };

/** Karatsuba on decimal digits, using BigInt for the arithmetic and counting single-digit multiplications. */
export const karatsuba: DCAlgorithm<'numbers'> = {
  id: 'karatsuba', name: 'Karatsuba multiplication', kind: 'numbers',
  purpose: 'Multiplies two n-digit numbers with three half-size products instead of four, so the work grows as n^1.585 instead of n².',
  recurrence: ['T(n) = 3·T(n/2) + O(n)', 'Master theorem: n^log₂3 ≈ n^1.585', 'Long multiplication: n² digit products'],
  complexity: { time: 'O(n^1.585)', naive: 'O(n²)', space: 'O(n)' },
  pseudocode: code,
  run(ctx, { x, y }) {
    const K = (a: bigint, b: bigint, role: string): bigint => {
      const n = Math.max(digits(a), digits(b));
      ctx.line(L.enter);
      const id = ctx.enter(n, `${short(a)} × ${short(b)}`, role);
      let r: bigint, detail: string[] = [];
      if (n === 1) {
        ctx.line(L.base);
        ctx.base(id, 1);
        r = a * b;
      } else {
        const m = Math.floor(n / 2), p = 10n ** BigInt(m);
        ctx.line(L.split);
        ctx.split(id, m);
        const a1 = a / p, a0 = a % p, b1 = b / p, b0 = b % p;
        ctx.line(L.sums);
        ctx.sums(id, digits(a1) + digits(b1)); // two additions of about m digits each
        const z2 = K(a1, b1, 'z₂ = high × high');
        const z0 = K(a0, b0, 'z₀ = low × low');
        const z1 = K(a1 + a0, b1 + b0, 'z₁ = (x₁+x₀) × (y₁+y₀)') - z2 - z0;
        ctx.line(L.combine);
        ctx.combine(id, 4 * n); // two subtractions and two shifted additions, each about n digits
        r = z2 * p * p + z1 * p + z0;
        detail = [`m = ${m}: x₁ = ${short(a1)}, x₀ = ${short(a0)}, y₁ = ${short(b1)}, y₀ = ${short(b0)}`, `z₂ = ${short(z2)}, z₀ = ${short(z0)}, z₁ = ${short(z1)}`];
      }
      ctx.line(L.leave);
      ctx.leave(id, short(r), { detail });
      return r;
    };
    return K(BigInt(x), BigInt(y), 'x × y').toString();
  },
};

/** Long multiplication's cost, for comparison: one digit product per pair of digits. */
export const schoolbookMultiplications = (x: string, y: string) => x.length * y.length;
