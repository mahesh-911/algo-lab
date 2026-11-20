import { C_CALLS, C_FILLS, C_HITS, VALUE, VISITS, type DPInput } from '../../core/dp/types';
import { pseudo } from '../../pseudocode/pseudo';
import type { DPAlgorithm } from '../dpTypes';
import { range } from './util';

type Fib = Extract<DPInput, { kind: 'fib' }>;
const shape = ({ n }: Fib) => ({ rows: 1, cols: n + 1, colLabels: range(n + 1), colTitle: 'n' });
const cellName = (_r: number, c: number) => `fib(${c})`;

const naive = pseudo({
  _fn: 'function fib(i)',
  call: '  start working on fib(i)',
  base: '  if i < 2: return i',
  _rec: '  v ← fib(i − 1) + fib(i − 2)   // both calls run in full',
  back: '  back in fib(i) with both answers',
  fill: '  return v',
});
const memo = pseudo({
  _fn: 'function fib(i)',
  hit: '  if memo[i] is known: return memo[i]   // reuse',
  call: '  start working on fib(i)',
  base: '  if i < 2: memo[i] ← i; return i',
  _rec: '  v ← fib(i − 1) + fib(i − 2)',
  back: '  back in fib(i) with both answers',
  fill: '  memo[i] ← v; return v',
});

export const fibNaive: DPAlgorithm<'fib'> = {
  pseudocode: naive.code,
  id: 'fib-naive', name: 'Fibonacci (plain recursion)', kind: 'fib',
  purpose: 'fib(n) = fib(n−1) + fib(n−2) with no memory: the same subproblems are solved again and again.',
  recurrence: ['fib(0) = 0, fib(1) = 1', 'fib(n) = fib(n−1) + fib(n−2)', 'Nothing is remembered between calls.'],
  complexity: { time: 'O(φⁿ) ≈ O(1.618ⁿ)', space: 'O(n) call stack' },
  counters: [C_CALLS, C_FILLS], maxSize: 25, showVisits: true,
  choiceLabel: (c) => (c === 0 ? 'base case' : 'sum of the two calls'),
  shape, cellName, answerCapacity: () => 0,
  run(ctx, { n }) {
    const { L } = naive;
    const f = (i: number): number => {
      ctx.line(L.call);
      ctx.call(0, i);
      if (i < 2) { ctx.line(L.base); ctx.fill(0, i, i, 0); return i; }
      const v = f(i - 1) + f(i - 2);
      ctx.line(L.back);
      ctx.focus(0, i);
      ctx.line(L.fill);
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
  pseudocode: memo.code,
  id: 'fib-memo', name: 'Fibonacci (memoized)', kind: 'fib',
  purpose: 'Same recursion, but each result is stored the first time and reused after that.',
  recurrence: ['fib(0) = 0, fib(1) = 1', 'fib(n) = fib(n−1) + fib(n−2)', 'Before computing, check the table (memo).'],
  complexity: { time: 'O(n)', space: 'O(n)' },
  counters: [C_CALLS, C_HITS, C_FILLS], maxSize: 78, // fib(78) is the largest that fits exactly in a double
  choiceLabel: (c) => (c === 0 ? 'base case' : 'sum of the two calls'),
  shape, cellName, answerCapacity: () => 0,
  run(ctx, { n }) {
    const { L } = memo;
    const f = (i: number): number => {
      ctx.line(L.hit);
      if (ctx.known(0, i)) return ctx.hit(0, i);
      ctx.line(L.call);
      ctx.call(0, i);
      if (i < 2) { ctx.line(L.base); ctx.fill(0, i, i, 0); return i; }
      const v = f(i - 1) + f(i - 2);
      ctx.line(L.back);
      ctx.focus(0, i);
      ctx.line(L.fill);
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
