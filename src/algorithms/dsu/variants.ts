import type { Recorder } from '../../core/engine/EventTape';
import { createDSUCtx, type DSUCtx } from '../../core/dsu/DSUContext';
import { forestShape } from '../../core/dsu/inspect';
import { OP_CONNECTED, OP_FIND, type DSUOp } from '../../core/dsu/types';
import { pseudo } from '../../pseudocode/pseudo';
import type { DSUVariant } from '../dsuTypes';

/** Line ids are the same for every variant; each listing only shows the lines that variant uses. */
function dsuPseudo(byRank: boolean, compress: boolean) {
  return pseudo({
    op: 'for each operation: find(x), union(x, y) or connected(x, y)',
    _find: 'function find(x)',
    hop: '  while parent[x] exists: x ← parent[x]   // walk up',
    root: '  r ← x   // the root names the set',
    compress: compress ? '  point every node on the path straight at r   // path compression' : '  (no path compression)',
    _ret: '  return r',
    _union: 'function union(x, y)',
    same: '  rx ← find(x); ry ← find(y); if rx = ry: already together',
    link: byRank ? '  hang the lower-rank root under the higher-rank one' : '  parent[rx] ← ry   // either way round',
    rankUp: byRank ? '  if the ranks were equal: rank of the new root + 1' : '  (no ranks)',
    _conn: 'function connected(x, y)',
    answer: '  return find(x) = find(y)',
  });
}
type DSULines = ReturnType<typeof dsuPseudo>['L'];
const LINES: DSULines = dsuPseudo(true, true).L;
const variant = (v: Omit<DSUVariant, 'pseudocode'>): DSUVariant => {
  const { code } = dsuPseudo(v.byRank, v.compress);
  // lines a variant never runs are context only, so the "every line is reached" check skips them
  const stepped = code.stepped.map((s, i) => s && !(i === LINES.compress && !v.compress) && !(i === LINES.rankUp && !v.byRank));
  return { ...v, pseudocode: { lines: code.lines, stepped } };
};

export const DSU_VARIANTS: DSUVariant[] = [
  variant({
    id: 'dsu-naive', name: 'Naive union-find', byRank: false, compress: false,
    purpose: 'Union hangs one root under the other, whichever way round. Trees can grow into long chains.',
    findCost: 'O(n) worst case',
  }),
  variant({
    id: 'dsu-rank', name: 'Union by rank', byRank: true, compress: false,
    purpose: 'Union hangs the shorter tree (lower rank) under the taller one, so height stays at most log₂ n.',
    findCost: 'O(log n)',
  }),
  variant({
    id: 'dsu-compress', name: 'Path compression', byRank: false, compress: true,
    purpose: 'Every find points each node on its path straight at the root, flattening the tree for next time.',
    findCost: 'O(log n) amortized',
  }),
  variant({
    id: 'dsu-both', name: 'Rank + path compression', byRank: true, compress: true,
    purpose: 'Both tricks together: the standard implementation. Each operation is effectively constant time.',
    findCost: 'O(α(n)) amortized (α ≤ 4 in practice)',
  }),
];

function find(ctx: DSUCtx, v: DSUVariant, x: number): number {
  const path: number[] = [];
  let cur = x;
  ctx.line(LINES.hop);
  while (ctx.parent(cur) >= 0) { ctx.hop(cur); path.push(cur); cur = ctx.parent(cur); }
  ctx.line(LINES.root);
  ctx.root(cur);
  ctx.line(LINES.compress);
  if (v.compress) for (const node of path) if (ctx.parent(node) !== cur) ctx.compress(node, cur);
  return cur;
}

/** Runs every operation in order; all changes go through the recorder. */
export function runDSU(v: DSUVariant, rec: Recorder, n: number, ops: readonly DSUOp[]): void {
  const ctx = createDSUCtx(rec, n);
  const L = LINES;
  const end = (i: number, result: number) => { ctx.line(L.op); ctx.opEnd(i, result); };
  ops.forEach((op, i) => {
    ctx.line(L.op);
    ctx.opStart(i, op.type, op.a, op.b);
    if (op.type === OP_FIND) { find(ctx, v, op.a); end(i, 1); return; }
    const ra = find(ctx, v, op.a), rb = find(ctx, v, op.b);
    if (op.type === OP_CONNECTED) { ctx.line(L.answer); ctx.answer(ra === rb); end(i, ra === rb ? 1 : 0); return; }
    if (ra === rb) { ctx.line(L.same); ctx.same(ra); end(i, 0); return; }
    ctx.line(L.link);
    if (v.byRank) {
      const [hi, lo] = ctx.rank(ra) >= ctx.rank(rb) ? [ra, rb] : [rb, ra];
      const tie = ctx.rank(ra) === ctx.rank(rb);
      ctx.link(lo, hi);
      ctx.line(L.rankUp);
      if (tie) ctx.rankUp(hi);
    } else {
      ctx.link(ra, rb); // root of a's set goes under root of b's set
    }
    end(i, 1);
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
