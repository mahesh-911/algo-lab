import { createBTreeCtx, type BTreeCtx } from '../../core/tree/BTreeContext';
import { btreeWalk } from '../../core/tree/inspect';
import { btreeSpecs, C_BORROWS, C_COMPARES, C_MERGES, C_SPLITS, C_VISITS, OP_DELETE, OP_INSERT } from '../../core/tree/types';
import type { TreeStructure } from '../treeTypes';

/** Index of the first key ≥ k in x, comparing left to right; `hit` when that key equals k. */
function scan(ctx: BTreeCtx, x: number, k: number): { i: number; hit: boolean } {
  let i = 0;
  while (i < ctx.n(x)) {
    const c = ctx.compare(x, i, k);
    if (c === 0) return { i, hit: true };
    if (c < 0) break;
    i++;
  }
  return { i, hit: false };
}

function search(ctx: BTreeCtx, k: number): boolean {
  let x = ctx.root();
  for (;;) {
    ctx.visit(x);
    const { i, hit } = scan(ctx, x, k);
    if (hit) { ctx.found(x, i); return true; }
    if (ctx.leaf(x)) { ctx.notFound(); return false; }
    x = ctx.child(x, i);
  }
}

/** CLRS insert: split full nodes on the way down, so there is always room for the key at the leaf. */
function insert(ctx: BTreeCtx, k: number): boolean {
  const full = 2 * ctx.t - 1;
  if (ctx.n(ctx.root()) === full) ctx.splitChild(ctx.growRoot(), 0);
  let x = ctx.root();
  for (;;) {
    ctx.visit(x);
    let { i, hit } = scan(ctx, x, k);
    if (hit) { ctx.duplicate(x); return false; }
    if (ctx.leaf(x)) { ctx.insertKey(x, i, k); return true; }
    if (ctx.n(ctx.child(x, i)) === full) {
      ctx.splitChild(x, i);
      const c = ctx.compare(x, i, k); // the median that just moved up
      if (c === 0) { ctx.duplicate(x); return false; }
      if (c > 0) i++;
    }
    x = ctx.child(x, i);
  }
}

/** CLRS delete: before descending into a child, make sure it has at least t keys (borrow or merge). */
function remove(ctx: BTreeCtx, x: number, k: number): boolean {
  const t = ctx.t;
  ctx.visit(x);
  let { i, hit } = scan(ctx, x, k);
  if (hit) {
    if (ctx.leaf(x)) { ctx.removeKey(x, i); return true; }
    const y = ctx.child(x, i), z = ctx.child(x, i + 1);
    if (ctx.n(y) >= t) { // replace with predecessor, then delete it from y
      let p = y;
      while (!ctx.leaf(p)) { ctx.visit(p); p = ctx.child(p, ctx.n(p)); }
      ctx.visit(p);
      const pred = ctx.key(p, ctx.n(p) - 1);
      ctx.setKey(x, i, pred);
      return remove(ctx, y, pred);
    }
    if (ctx.n(z) >= t) { // replace with successor, then delete it from z
      let q = z;
      while (!ctx.leaf(q)) { ctx.visit(q); q = ctx.child(q, 0); }
      ctx.visit(q);
      const succ = ctx.key(q, 0);
      ctx.setKey(x, i, succ);
      return remove(ctx, z, succ);
    }
    ctx.merge(x, i); // both children minimal: pull k down into one merged node
    if (x === ctx.root() && ctx.n(x) === 0) ctx.shrinkRoot();
    return remove(ctx, y, k);
  }
  if (ctx.leaf(x)) { ctx.notFound(); return false; }
  if (ctx.n(ctx.child(x, i)) === t - 1) {
    if (i > 0 && ctx.n(ctx.child(x, i - 1)) >= t) ctx.borrowFromLeft(x, i);
    else if (i < ctx.n(x) && ctx.n(ctx.child(x, i + 1)) >= t) ctx.borrowFromRight(x, i);
    else {
      if (i === ctx.n(x)) i--; // merge with the left sibling instead
      ctx.merge(x, i);
      if (x === ctx.root() && ctx.n(x) === 0) { const only = ctx.child(x, 0); ctx.shrinkRoot(); return remove(ctx, only, k); }
    }
  }
  return remove(ctx, ctx.child(x, i), k);
}

export const btree: TreeStructure = {
  id: 'btree', name: 'B-tree', kind: 'btree',
  purpose: 'Wide nodes holding many sorted keys; all leaves at the same depth. Built for disks: each node is one read.',
  counters: [C_VISITS, C_COMPARES, C_SPLITS, C_MERGES, C_BORROWS],
  complexity: { search: 'O(log n) reads', insert: 'O(log n)', delete: 'O(log n)', space: 'O(n)' },
  specs: (ops, p) => btreeSpecs(ops, p.t),
  run(rec, ops, p) {
    const ctx = createBTreeCtx(rec, p.t);
    ctx.init();
    ops.forEach((op, i) => {
      ctx.opStart(i, op.type, op.key);
      const ok = op.type === OP_INSERT ? insert(ctx, op.key)
        : op.type === OP_DELETE ? remove(ctx, ctx.root(), op.key)
          : search(ctx, op.key);
      ctx.opEnd(i, ok);
    });
  },
  summarize(_ops, st, p) {
    const w = btreeWalk(st, true);
    const binary = w.keys.length === 0 ? 0 : Math.ceil(Math.log2(w.keys.length + 1));
    return [
      `${w.keys.length} keys in ${w.nodes} node${w.nodes === 1 ? '' : 's'}, ${w.height} level${w.height === 1 ? '' : 's'} (up to ${2 * p.t - 1} keys per node).`,
      w.keys.length > 0 ? `A balanced binary tree would need ${binary} levels: fewer levels means fewer disk reads.` : '',
    ].filter(Boolean);
  },
};
