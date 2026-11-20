import { C_CALLS, C_FILLS, C_LOOKUPS, C_TRACE, VALUE, type DPInput } from '../../core/dp/types';
import { pseudo } from '../../pseudocode/pseudo';
import type { DPAlgorithm } from '../dpTypes';
import { stringShape } from './lcs';
import { answerItems } from './util';

type Strs = Extract<DPInput, { kind: 'strings' }>;
export const OP_MATCH = 0, OP_SUB = 1, OP_DEL = 2, OP_INS = 3;
/** op, plus 1-based positions so -1 can be stored as 0. */
export const encodeOp = (op: number, i: number, j: number) => op * 1_000_000 + (i + 1) * 1000 + (j + 1);
export const decodeOp = (x: number) => ({ op: Math.floor(x / 1_000_000), i: Math.floor((x % 1_000_000) / 1000) - 1, j: (x % 1000) - 1 });

export function describeEdits({ a, b }: Strs, items: number[], max = 8): string[] {
  const ops = items.map(decodeOp).filter((o) => o.op !== OP_MATCH);
  const text = ops.slice(0, max).map(({ op, i, j }) =>
    op === OP_SUB ? `change '${a[i]}' → '${b[j]}'` : op === OP_DEL ? `delete '${a[i]}'` : `insert '${b[j]}'`);
  return ops.length > max ? [...text, `… and ${ops.length - max} more`] : text;
}

const { code, L } = pseudo({
  _rows: 'for i ← 0 to m',
  call: '  for j ← 0 to n',
  base: '    if i = 0 or j = 0: dp[i][j] ← i + j   // insert or delete everything',
  match: '    else if a[i−1] = b[j−1]: dp[i][j] ← dp[i−1][j−1]   // free',
  look: '    else: change ← dp[i−1][j−1]; delete ← dp[i−1][j]; insert ← dp[i][j−1]',
  best: '      dp[i][j] ← 1 + min(change, delete, insert)',
  _trace: 'i ← m; j ← n   // walk back to list the edits',
  start: 'start at dp[m][n]',
  _loop: 'while i > 0 or j > 0',
  step: '  follow the case that produced dp[i][j]: keep, change, delete or insert',
});

export const editDistance: DPAlgorithm<'strings'> = {
  pseudocode: code,
  id: 'edit', name: 'Edit distance', kind: 'strings',
  purpose: 'Fewest single-character inserts, deletes or changes that turn a into b (Levenshtein).',
  recurrence: [
    'dp[i][j] = edits to turn a[0..i) into b[0..j)',
    'dp[i][0] = i,  dp[0][j] = j',
    'a[i−1] = b[j−1]:  dp[i−1][j−1]',
    'otherwise:  1 + min(change ↖, delete ↑, insert ←)',
  ],
  complexity: { time: 'O(m·n)', space: 'O(m·n)' },
  counters: [C_CALLS, C_LOOKUPS, C_FILLS, C_TRACE], maxSize: 300,
  choiceLabel: (c) => ['empty prefix', 'characters match: free', 'change a character (↖ + 1)', 'delete from a (↑ + 1)', 'insert into a (← + 1)'][c] ?? '',
  shape: stringShape,
  answerCapacity: ({ a, b }) => a.length + b.length,
  run(ctx, { a, b }) {
    const m = a.length, n = b.length;
    for (let i = 0; i <= m; i++) {
      for (let j = 0; j <= n; j++) {
        ctx.line(L.call);
        ctx.call(i, j);
        if (i === 0 || j === 0) { ctx.line(L.base); ctx.fill(i, j, i + j, 0); continue; }
        if (a[i - 1] === b[j - 1]) { ctx.line(L.match); ctx.fill(i, j, ctx.lookup(i - 1, j - 1), 1); continue; }
        ctx.line(L.look);
        const sub = ctx.lookup(i - 1, j - 1), del = ctx.lookup(i - 1, j), ins = ctx.lookup(i, j - 1);
        const best = Math.min(sub, del, ins);
        ctx.line(L.best);
        ctx.fill(i, j, best + 1, best === sub ? 2 : best === del ? 3 : 4);
      }
    }
    let i = m, j = n;
    ctx.line(L.start);
    ctx.trace(i, j);
    ctx.line(L.step);
    while (i > 0 || j > 0) {
      const here = ctx.peek(i, j);
      if (i > 0 && j > 0 && a[i - 1] === b[j - 1] && here === ctx.peek(i - 1, j - 1)) { ctx.answer(encodeOp(OP_MATCH, i - 1, j - 1)); i--; j--; }
      else if (i > 0 && j > 0 && here === ctx.peek(i - 1, j - 1) + 1) { ctx.answer(encodeOp(OP_SUB, i - 1, j - 1)); i--; j--; }
      else if (i > 0 && here === ctx.peek(i - 1, j) + 1) { ctx.answer(encodeOp(OP_DEL, i - 1, -1)); i--; }
      else { ctx.answer(encodeOp(OP_INS, -1, j - 1)); j--; }
      ctx.trace(i, j);
    }
  },
  summarize(input, st) {
    const d = st[VALUE][st[VALUE].length - 1];
    const edits = describeEdits(input, answerItems(st).reverse());
    return [`Distance ${d}${d === 0 ? ': the strings are equal' : ''}.`, ...(edits.length ? [`Edits: ${edits.join(', ')}`] : [])];
  },
};
