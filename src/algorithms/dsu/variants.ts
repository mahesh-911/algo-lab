import type { Recorder } from '../../core/engine/EventTape';
import { createDSUCtx, type DSUCtx } from '../../core/dsu/DSUContext';
import { forestShape } from '../../core/dsu/inspect';
import { OP_CONNECTED, OP_FIND, type DSUOp } from '../../core/dsu/types';
import type { DSUVariant } from '../dsuTypes';

export const DSU_VARIANTS: DSUVariant[] = [
  {
    id: 'dsu-naive', name: 'Naive union-find', byRank: false, compress: false,
    purpose: 'Union hangs one root under the other, whichever way round. Trees can grow into long chains.',
    findCost: 'O(n) worst case',
  },
  {
    id: 'dsu-rank', name: 'Union by rank', byRank: true, compress: false,
    purpose: 'Union hangs the shorter tree (lower rank) under the taller one, so height stays at most log₂ n.',
    findCost: 'O(log n)',
  },
  {
    id: 'dsu-compress', name: 'Path compression', byRank: false, compress: true,
    purpose: 'Every find points each node on its path straight at the root, flattening the tree for next time.',
    findCost: 'O(log n) amortized',
  },
  {
    id: 'dsu-both', name: 'Rank + path compression', byRank: true, compress: true,
    purpose: 'Both tricks together: the standard implementation. Each operation is effectively constant time.',
    findCost: 'O(α(n)) amortized (α ≤ 4 in practice)',
  },
];

function find(ctx: DSUCtx, v: DSUVariant, x: number): number {
  const path: number[] = [];
  let cur = x;
  while (ctx.parent(cur) >= 0) { ctx.hop(cur); path.push(cur); cur = ctx.parent(cur); }
  ctx.root(cur);
  if (v.compress) for (const node of path) if (ctx.parent(node) !== cur) ctx.compress(node, cur);
  return cur;
}

/** Runs every operation in order; all changes go through the recorder. */
export function runDSU(v: DSUVariant, rec: Recorder, n: number, ops: readonly DSUOp[]): void {
  const ctx = createDSUCtx(rec, n);
  ops.forEach((op, i) => {
    ctx.opStart(i, op.type, op.a, op.b);
    if (op.type === OP_FIND) { find(ctx, v, op.a); ctx.opEnd(i, 1); return; }
    const ra = find(ctx, v, op.a), rb = find(ctx, v, op.b);
    if (op.type === OP_CONNECTED) { ctx.answer(ra === rb); ctx.opEnd(i, ra === rb ? 1 : 0); return; }
    if (ra === rb) { ctx.same(ra); ctx.opEnd(i, 0); return; }
    if (v.byRank) {
      const [hi, lo] = ctx.rank(ra) >= ctx.rank(rb) ? [ra, rb] : [rb, ra];
      const tie = ctx.rank(ra) === ctx.rank(rb);
      ctx.link(lo, hi);
      if (tie) ctx.rankUp(hi);
    } else {
      ctx.link(ra, rb); // root of a's set goes under root of b's set
    }
    ctx.opEnd(i, 1);
  });
}

export function summarizeDSU(v: DSUVariant, n: number, state: readonly Float64Array[]): string[] {
  const { sets, height } = forestShape(state);
  const lines = [`${n} elements in ${sets} set${sets === 1 ? '' : 's'}; tallest tree has height ${height}.`];
  if (v.byRank) lines.push(`Union by rank guarantees height ≤ log₂ ${n} ≈ ${Math.floor(Math.log2(n))}.`);
  if (!v.byRank && !v.compress && height > 2 * Math.log2(n)) lines.push('A long chain: finds on its deepest elements walk every pointer.');
  if (v.compress) lines.push('Compressed paths: elements found once now point straight at their root.');
  return lines;
}
