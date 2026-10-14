import { C_CALLS, C_FILLS, C_HITS, VALUE, VISITS, type DPInput } from '../../core/dp/types';
import type { DPAlgorithm } from '../dpTypes';
import { range } from './util';

type Fib = Extract<DPInput, { kind: 'fib' }>;
const shape = ({ n }: Fib) => ({ rows: 1, cols: n + 1, colLabels: range(n + 1), colTitle: 'n' });
const cellName = (_r: number, c: number) => `fib(${c})`;

export const fibNaive: DPAlgorithm<'fib'> = {
  id: 'fib-naive', name: 'Fibonacci (plain recursion)', kind: 'fib',
  purpose: 'fib(n) = fib(n−1) + fib(n−2) with no memory: the same subproblems are solved again and again.',
  recurrence: ['fib(0) = 0, fib(1) = 1', 'fib(n) = fib(n−1) + fib(n−2)', 'Nothing is remembered between calls.'],
  complexity: { time: 'O(φⁿ) ≈ O(1.618ⁿ)', space: 'O(n) call stack' },
  counters: [C_CALLS, C_FILLS], maxSize: 25, showVisits: true,
  choiceLabel: (c) => (c === 0 ? 'base case' : 'sum of the two calls'),
  shape, cellName, answerCapacity: () => 0,
  run(ctx, { n }) {
    const f = (i: number): number => {
      ctx.call(0, i);
      if (i < 2) { ctx.fill(0, i, i, 0); return i; }
      const v = f(i - 1) + f(i - 2);
      ctx.focus(0, i);
      ctx.fill(0, i, v, 1);
      return v;
    };
    f(n);
  },
  summarize({ n }, st) {
    const calls = st[VISITS].reduce((a, b) => a + b, 0);
    const worst = n >= 1 ? st[VISITS][1] : 0;
    return [
      `fib(${n}) = ${st[VALUE][n]}`,
      `${calls.toLocaleString()} calls for only ${n + 1} different subproblems.`,
      n >= 2 ? `fib(1) alone was recomputed ${worst.toLocaleString()} times (shown as ×count in each cell).` : '',
      'Compare with the memoized version.',
    ].filter(Boolean);
  },
};

export const fibMemo: DPAlgorithm<'fib'> = {
  id: 'fib-memo', name: 'Fibonacci (memoized)', kind: 'fib',
  purpose: 'Same recursion, but each result is stored the first time and reused after that.',
  recurrence: ['fib(0) = 0, fib(1) = 1', 'fib(n) = fib(n−1) + fib(n−2)', 'Before computing, check the table (memo).'],
  complexity: { time: 'O(n)', space: 'O(n)' },
  counters: [C_CALLS, C_HITS, C_FILLS], maxSize: 78, // fib(78) is the largest that fits exactly in a double
  choiceLabel: (c) => (c === 0 ? 'base case' : 'sum of the two calls'),
  shape, cellName, answerCapacity: () => 0,
  run(ctx, { n }) {
    const f = (i: number): number => {
      if (ctx.known(0, i)) return ctx.hit(0, i);
      ctx.call(0, i);
      if (i < 2) { ctx.fill(0, i, i, 0); return i; }
      const v = f(i - 1) + f(i - 2);
      ctx.focus(0, i);
      ctx.fill(0, i, v, 1);
      return v;
    };
    f(n);
  },
  summarize({ n }, st) {
    const calls = st[VISITS].reduce((a, b) => a + b, 0);
    return [`fib(${n}) = ${st[VALUE][n]}`, `${calls.toLocaleString()} calls: each subproblem is solved exactly once.`];
  },
};
