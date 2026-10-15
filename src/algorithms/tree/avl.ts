import { createBinaryCtx, type BinaryCtx, type Side } from '../../core/tree/BinaryContext';
import { binarySpecs, C_CREATED, C_ROTATIONS, C_VISITS, OP_DELETE, OP_INSERT } from '../../core/tree/types';
import type { TreeStructure } from '../treeTypes';
import { binarySummary } from './binarySummary';

/** After a change below n, restore |balance| ≤ 1 at n with one or two rotations. */
function rebalance(ctx: BinaryCtx, n: number, parent: number, side: Side): void {
  ctx.fixHeight(n);
  const b = ctx.balance(n);
  if (b > 1) {
    if (ctx.balance(ctx.left(n)) < 0) ctx.rotate(ctx.left(n), n, 0, 'left'); // left-right case
    ctx.rotate(n, parent, side, 'right');
  } else if (b < -1) {
    if (ctx.balance(ctx.right(n)) > 0) ctx.rotate(ctx.right(n), n, 1, 'right'); // right-left case
    ctx.rotate(n, parent, side, 'left');
  }
}

function insert(ctx: BinaryCtx, n: number, parent: number, side: Side, k: number): boolean {
  if (n < 0) { ctx.create(k, parent, side); return true; }
  const c = ctx.step(n, k);
  if (c === 0) { ctx.duplicate(n); return false; }
  const d: Side = c < 0 ? 0 : 1;
  if (!insert(ctx, ctx.child(n, d), n, d, k)) return false;
  rebalance(ctx, n, parent, side);
  return true;
}

function remove(ctx: BinaryCtx, n: number, parent: number, side: Side, k: number): boolean {
  if (n < 0) { ctx.notFound(); return false; }
  const c = ctx.step(n, k);
  if (c !== 0) {
    const d: Side = c < 0 ? 0 : 1;
    if (!remove(ctx, ctx.child(n, d), n, d, k)) return false;
  } else if (ctx.left(n) < 0 || ctx.right(n) < 0) {
    ctx.found(n);
    ctx.remove(n, parent, side, ctx.left(n) >= 0 ? ctx.left(n) : ctx.right(n));
    return true;
  } else {
    ctx.found(n);
    let s = ctx.right(n);
    ctx.succ(s);
    while (ctx.left(s) >= 0) { s = ctx.left(s); ctx.succ(s); }
    const sk = ctx.key(s);
    ctx.setKey(n, sk);
    remove(ctx, ctx.right(n), n, 1, sk); // removes the successor, rebalancing on the way back up
  }
  rebalance(ctx, n, parent, side);
  return true;
}

function search(ctx: BinaryCtx, k: number): boolean {
  let n = ctx.root();
  while (n >= 0) {
    const c = ctx.step(n, k);
    if (c === 0) { ctx.found(n); return true; }
    n = ctx.child(n, c < 0 ? 0 : 1);
  }
  ctx.notFound();
  return false;
}

/** AVL tree: after every insert or delete, heights of the two subtrees of any node differ by at most 1. */
export const avl: TreeStructure = {
  id: 'avl', name: 'AVL tree', kind: 'binary',
  purpose: 'A BST that rotates nodes after each change so the two sides of every node differ in height by at most 1.',
  counters: [C_VISITS, C_ROTATIONS, C_CREATED],
  complexity: { search: 'O(log n)', insert: 'O(log n)', delete: 'O(log n)', space: 'O(n)' },
  specs: binarySpecs,
  run(rec, ops) {
    const ctx = createBinaryCtx(rec);
    ops.forEach((op, i) => {
      ctx.opStart(i, op.type, op.key);
      const ok = op.type === OP_INSERT ? insert(ctx, ctx.root(), -1, 0, op.key)
        : op.type === OP_DELETE ? remove(ctx, ctx.root(), -1, 0, op.key)
          : search(ctx, op.key);
      ctx.opEnd(i, ok);
    });
  },
  summarize: (_ops, st) => binarySummary(st, ['Small numbers beside nodes are balance factors (left height − right height).']),
};
