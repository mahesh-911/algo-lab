import { C_CALLS, C_FILLS, C_LOOKUPS, C_TRACE, type DPInput } from '../../core/dp/types';
import { pseudo } from '../../pseudocode/pseudo';
import type { DPAlgorithm } from '../dpTypes';
import { answerItems, clip } from './util';

type Strs = Extract<DPInput, { kind: 'strings' }>;
export const stringShape = ({ a, b }: Strs) => ({
  rows: a.length + 1, cols: b.length + 1, rowLabels: ['∅', ...a], colLabels: ['∅', ...b], rowTitle: 'a', colTitle: 'b',
});

const { code, L } = pseudo({
  _rows: 'for i ← 0 to m',
  call: '  for j ← 0 to n',
  base: '    if i = 0 or j = 0: dp[i][j] ← 0',
  match: '    else if a[i−1] = b[j−1]: dp[i][j] ← dp[i−1][j−1] + 1',
  look: '    else: up ← dp[i−1][j]; left ← dp[i][j−1]',
  best: '      dp[i][j] ← max(up, left)',
  _trace: 'i ← m; j ← n   // walk back to read the answer',
  start: 'start at dp[m][n]',
  _loop: 'while i > 0 and j > 0',
  take: '  if a[i−1] = b[j−1]: a[i−1] is in the LCS; i−−; j−−',
  move: '  else move to the larger of up and left',
});

export const lcs: DPAlgorithm<'strings'> = {
  pseudocode: code,
  id: 'lcs', name: 'Longest common subsequence', kind: 'strings',
  purpose: 'Longest sequence of characters that appears, in order, in both strings.',
  recurrence: [
    'dp[i][j] = LCS length of a[0..i) and b[0..j)',
    'a[i−1] = b[j−1]:  dp[i−1][j−1] + 1',
    'otherwise:  max(dp[i−1][j], dp[i][j−1])',
  ],
  complexity: { time: 'O(m·n)', space: 'O(m·n)' },
  counters: [C_CALLS, C_LOOKUPS, C_FILLS, C_TRACE], maxSize: 300,
  choiceLabel: (c) => ['empty prefix', 'characters match: diagonal + 1', 'drop a character of a (from above)', 'drop a character of b (from left)'][c] ?? '',
  shape: stringShape,
  answerCapacity: ({ a, b }) => Math.min(a.length, b.length),
  run(ctx, { a, b }) {
    const m = a.length, n = b.length;
    for (let i = 0; i <= m; i++) {
      for (let j = 0; j <= n; j++) {
        ctx.line(L.call);
        ctx.call(i, j);
        if (i === 0 || j === 0) { ctx.line(L.base); ctx.fill(i, j, 0, 0); continue; }
        if (a[i - 1] === b[j - 1]) { ctx.line(L.match); ctx.fill(i, j, ctx.lookup(i - 1, j - 1) + 1, 1); continue; }
        ctx.line(L.look);
        const up = ctx.lookup(i - 1, j), left = ctx.lookup(i, j - 1);
        ctx.line(L.best);
        if (up >= left) ctx.fill(i, j, up, 2); else ctx.fill(i, j, left, 3);
      }
    }
    let i = m, j = n;
    ctx.line(L.start);
    ctx.trace(i, j);
    while (i > 0 && j > 0) {
      if (a[i - 1] === b[j - 1]) { ctx.line(L.take); ctx.answer(i - 1); i--; j--; }
      else { ctx.line(L.move); if (ctx.peek(i - 1, j) >= ctx.peek(i, j - 1)) i--; else j--; }
      ctx.trace(i, j);
    }
  },
  summarize({ a }, st) {
    const idx = answerItems(st).reverse();
    const s = idx.map((i) => a[i]).join('');
    return [`Length ${s.length}${s ? `: "${clip(s)}"` : ' (nothing in common)'}`, 'Green cells are the traceback path; diagonal steps are matches.'];
  },
};
