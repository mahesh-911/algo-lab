import { createBTreeCtx, type BTreeCtx } from '../../core/tree/BTreeContext';
import { btreeWalk } from '../../core/tree/inspect';
import { btreeSpecs, C_BORROWS, C_COMPARES, C_MERGES, C_SPLITS, C_VISITS, OP_DELETE, OP_INSERT } from '../../core/tree/types';
import { pseudo } from '../../pseudocode/pseudo';
import type { TreeStructure } from '../treeTypes';

const { code, L } = pseudo({
  init: 'start with an empty leaf as the root',
  op: 'for each operation: insert, delete or search key k',
  _search: 'search(k): from the root down',
  sVisit: '  read node x',
  sScan: '  scan its keys left to right for the first key ≥ k',
  sFound: '  if it equals k: found; if x is a leaf: not found; else go down that child',
  _insert: 'insert(k):   // split full nodes on the way down, so a leaf always has room',
  grow: '  if the root is full: make a new root above it and split the old one',
  iVisit: '  read node x',
  iScan: '  scan for the first key ≥ k',
  iDup: '  if it equals k: already there, stop',
  iLeaf: '  if x is a leaf: insert k at that position, done',
  iSplit: '  if the child to go down is full: split it, its median moves up into x',
  iMedian: '    compare k with the median to pick the left or right half',
  _delete: 'delete(x, k):   // make sure every child we enter has at least t keys',
  dVisit: '  read node x; scan for the first key ≥ k',
  dLeaf: '  k in a leaf: remove it',
  dPred: '  k inside, left child has ≥ t keys: replace k by its predecessor, delete that',
  dSucc: '  k inside, right child has ≥ t keys: replace k by its successor, delete that',
  dMergeHit: '  k inside, both children minimal: merge them around k, delete from the result',
  dNotFound: '  k not here and x is a leaf: not found',
  dBorrow: '  the child to enter has t − 1 keys: borrow a key from a sibling with ≥ t',
  dMerge: '    or, if both siblings are minimal: merge with one (the root may shrink)',
  _dRec: '  delete from that child',
});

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
    ctx.line(L.sVisit);
    ctx.visit(x);
    ctx.line(L.sScan);
    const { i, hit } = scan(ctx, x, k);
    ctx.line(L.sFound);
    if (hit) { ctx.found(x, i); return true; }
    if (ctx.leaf(x)) { ctx.notFound(); return false; }
    x = ctx.child(x, i);
  }
}

/** CLRS insert: split full nodes on the way down, so there is always room for the key at the leaf. */
function insert(ctx: BTreeCtx, k: number): boolean {
  const full = 2 * ctx.t - 1;
  ctx.line(L.grow);
  if (ctx.n(ctx.root()) === full) ctx.splitChild(ctx.growRoot(), 0);
  let x = ctx.root();
  for (;;) {
    ctx.line(L.iVisit);
    ctx.visit(x);
    ctx.line(L.iScan);
    let { i, hit } = scan(ctx, x, k);
    if (hit) { ctx.line(L.iDup); ctx.duplicate(x); return false; }
    if (ctx.leaf(x)) { ctx.line(L.iLeaf); ctx.insertKey(x, i, k); return true; }
    if (ctx.n(ctx.child(x, i)) === full) {
      ctx.line(L.iSplit);
      ctx.splitChild(x, i);
      ctx.line(L.iMedian);
      const c = ctx.compare(x, i, k); // the median that just moved up
      if (c === 0) { ctx.line(L.iDup); ctx.duplicate(x); return false; }
      if (c > 0) i++;
    }
    x = ctx.child(x, i);
  }
}

/** CLRS delete: before descending into a child, make sure it has at least t keys (borrow or merge). */
function remove(ctx: BTreeCtx, x: number, k: number): boolean {
  const t = ctx.t;
  ctx.line(L.dVisit);
  ctx.visit(x);
  let { i, hit } = scan(ctx, x, k);
  if (hit) {
    if (ctx.leaf(x)) { ctx.line(L.dLeaf); ctx.removeKey(x, i); return true; }
    const y = ctx.child(x, i), z = ctx.child(x, i + 1);
    if (ctx.n(y) >= t) { // replace with predecessor, then delete it from y
      ctx.line(L.dPred);
      let p = y;
      while (!ctx.leaf(p)) { ctx.visit(p); p = ctx.child(p, ctx.n(p)); }
      ctx.visit(p);
      const pred = ctx.key(p, ctx.n(p) - 1);
      ctx.setKey(x, i, pred);
      return remove(ctx, y, pred);
    }
    if (ctx.n(z) >= t) { // replace with successor, then delete it from z
      ctx.line(L.dSucc);
      let q = z;
      while (!ctx.leaf(q)) { ctx.visit(q); q = ctx.child(q, 0); }
      ctx.visit(q);
      const succ = ctx.key(q, 0);
      ctx.setKey(x, i, succ);
      return remove(ctx, z, succ);
    }
    ctx.line(L.dMergeHit);
    ctx.merge(x, i); // both children minimal: pull k down into one merged node
    if (x === ctx.root() && ctx.n(x) === 0) ctx.shrinkRoot();
    return remove(ctx, y, k);
  }
  if (ctx.leaf(x)) { ctx.line(L.dNotFound); ctx.notFound(); return false; }
  if (ctx.n(ctx.child(x, i)) === t - 1) {
    ctx.line(L.dBorrow);
    if (i > 0 && ctx.n(ctx.child(x, i - 1)) >= t) ctx.borrowFromLeft(x, i);
    else if (i < ctx.n(x) && ctx.n(ctx.child(x, i + 1)) >= t) ctx.borrowFromRight(x, i);
    else {
      ctx.line(L.dMerge);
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
  pseudocode: code,
  specs: (ops, p) => btreeSpecs(ops, p.t),
  run(rec, ops, p) {
    const ctx = createBTreeCtx(rec, p.t);
    ctx.line(L.init);
    ctx.init();
    ops.forEach((op, i) => {
      ctx.line(L.op);
      ctx.opStart(i, op.type, op.key);
      const ok = op.type === OP_INSERT ? insert(ctx, op.key)
        : op.type === OP_DELETE ? remove(ctx, ctx.root(), op.key)
          : search(ctx, op.key);
      ctx.line(L.op);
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
