/** Divide and conquer: big-number multiplication, matrix multiplication, closest pair of points. */

export interface NumbersInput { kind: 'numbers'; x: string; y: string }          // non-negative decimal integers
export interface MatricesInput { kind: 'matrices'; n: number; a: number[]; b: number[]; leaf: number } // n×n, row-major; n a power of 2
export interface PointsInput { kind: 'points'; xs: number[]; ys: number[] }
export type DCInput = NumbersInput | MatricesInput | PointsInput;
export type DCKind = DCInput['kind'];

export const MAX_DIGITS = 64;          // visualization (3^6 ≈ 729 leaf calls)
export const MAX_MATRIX_N = 16;
export const MAX_POINTS = 400;

/** One call in the recursion tree. Calls are numbered in the order they start (pre-order). */
export interface CallInfo {
  parent: number;
  depth: number;
  size: number;           // problem size: digits, matrix side, or number of points
  label: string;          // what this call works on, e.g. "1234 × 5678"
  role: string;           // why the parent made it, e.g. "z₀ = low × low"
  result: string;         // filled in when it returns
  /** Strassen: the operands and result, for drawing (only for small matrices). */
  matrices?: { a: number[]; b: number[]; c: number[]; n: number };
  /** A line or two on what happened inside the call, for the inspector. */
  detail?: string[];
  /** Closest pair: the index range [lo, hi) of points sorted by x. */
  range?: [number, number];
}

// ---- State ----
export const CSTATE = 0, META = 1;
export const C_UNSEEN = 0, C_ACTIVE = 1, C_DONE = 2;
/** Running totals live in state, so any frame shows exact counts so far. */
export const M_CURRENT = 0, M_MULS = 1, M_ADDS = 2, M_DISTS = 3, M_DEPTH = 4,
  // closest pair
  M_SPLIT = 5, M_DELTA = 6, M_BEST_I = 7, M_BEST_J = 8, M_BEST_D = 9, M_CMP_I = 10, M_CMP_J = 11, M_LO = 12, M_HI = 13;
export const META_SIZE = 14;
// closest pair: per point
export const PMARK = 2;
export const P_OUT = 0, P_RANGE = 1, P_STRIP = 2, P_CMP = 3;

export const dcSpecs = (calls: number, points: number) => [
  { name: 'call', size: calls, init: C_UNSEEN },
  { name: 'meta', size: META_SIZE, init: -1 },
  { name: 'point', size: points, init: P_OUT },
];

// ---- Events ----
export const DEV = {
  enter: 0,    // a=call id, b=parent, c=depth
  leave: 1,    // a=call id
  base: 2,     // a=call id, v=multiplications done directly
  combine: 3,  // a=call id, v=additions
  split: 4,    // a=call id, v=split position (closest pair: x of the dividing line)
  strip: 5,    // a=call id, b=points in the strip, v=delta
  dist: 6,     // a=i, b=j, v=distance (closest pair)
  best: 7,     // a=i, b=j, v=distance: new closest pair
  sums: 8,     // a=call id, v=additions (Karatsuba x1+x0, Strassen S1..S10)
} as const;

export const DC_COUNTERS = {
  names: ['Calls'] as const,
  counterOf: Int8Array.from([0, -1, -1, -1, -1, -1, -1, -1, -1]),
};
