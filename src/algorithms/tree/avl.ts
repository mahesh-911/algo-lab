import { createBinaryCtx, type BinaryCtx, type Side } from '../../core/tree/BinaryContext';
import { binarySpecs, C_CREATED, C_ROTATIONS, C_VISITS, OP_DELETE, OP_INSERT } from '../../core/tree/types';
import { pseudo } from '../../pseudocode/pseudo';
import type { TreeStructure } from '../treeTypes';
import { binarySummary } from './binarySummary';

const { code, L } = pseudo({
  op: 'for each operation: insert, delete or search key k',
  _insFn: 'function insert(n, k)',
  create: '  if n is empty: return a new node for k',
  insStep: '  compare k with n.key; insert into the left or right subtree',
  dup: '  if equal: k is already there, stop',
  _insFix: '  rebalance(n) on the way back up',
  _delFn: 'function delete(n, k)',
  notFound: '  if n is empty: k is not in the tree',
  delStep: '  compare k with n.key; if different, delete from that subtree',
  removeEasy: '  found, at most one child: let the child take its place',
  succ: '  found, two children: walk to the smallest key on the right',
  copy: '    copy it here, then delete it from the right subtree',
  _delFix: '  rebalance(n) on the way back up',
  _searchFn: 'function search(k)',
  searchStep: '  walk down: left if k < key, right if k > key',
  found: '  found k (or the walk ends at an empty spot: not found)',
  _fixFn: 'function rebalance(n)',
  height: '  n.height ← 1 + max(height of left, height of right)',
  rotLeftRight: '  if left side 2 taller: if its left child leans right, rotate that child left',
  rotRight: '    rotate n right',
  rotRightLeft: '  if right side 2 taller: if its right child leans left, rotate that child right',
  rotLeft: '    rotate n left',
});

/** After a change below n, restore |balance| ≤ 1 at n with one or two rotations. */
function rebalance(ctx: BinaryCtx, n: number, parent: number, side: Side): void {
  ctx.line(L.height);
  ctx.fixHeight(n);
  const b = ctx.balance(n);
  if (b > 1) {
    ctx.line(L.rotLeftRight);
    if (ctx.balance(ctx.left(n)) < 0) ctx.rotate(ctx.left(n), n, 0, 'left'); // left-right case
    ctx.line(L.rotRight);
    ctx.rotate(n, parent, side, 'right');
  } else if (b < -1) {
    ctx.line(L.rotRightLeft);
    if (ctx.balance(ctx.right(n)) > 0) ctx.rotate(ctx.right(n), n, 1, 'right'); // right-left case
    ctx.line(L.rotLeft);
    ctx.rotate(n, parent, side, 'left');
  }
}

function insert(ctx: BinaryCtx, n: number, parent: number, side: Side, k: number): boolean {
  if (n < 0) { ctx.line(L.create); ctx.create(k, parent, side); return true; }
  ctx.line(L.insStep);
  const c = ctx.step(n, k);
  if (c === 0) { ctx.line(L.dup); ctx.duplicate(n); return false; }
  const d: Side = c < 0 ? 0 : 1;
  if (!insert(ctx, ctx.child(n, d), n, d, k)) return false;
  rebalance(ctx, n, parent, side);
  return true;
}

function remove(ctx: BinaryCtx, n: number, parent: number, side: Side, k: number): boolean {
  if (n < 0) { ctx.line(L.notFound); ctx.notFound(); return false; }
  ctx.line(L.delStep);
  const c = ctx.step(n, k);
  if (c !== 0) {
    const d: Side = c < 0 ? 0 : 1;
    if (!remove(ctx, ctx.child(n, d), n, d, k)) return false;
  } else if (ctx.left(n) < 0 || ctx.right(n) < 0) {
    ctx.line(L.removeEasy);
    ctx.found(n);
    ctx.remove(n, parent, side, ctx.left(n) >= 0 ? ctx.left(n) : ctx.right(n));
    return true;
  } else {
    ctx.line(L.succ);
    ctx.found(n);
    let s = ctx.right(n);
    ctx.succ(s);
    while (ctx.left(s) >= 0) { s = ctx.left(s); ctx.succ(s); }
    const sk = ctx.key(s);
    ctx.line(L.copy);
    ctx.setKey(n, sk);
    remove(ctx, ctx.right(n), n, 1, sk); // removes the successor, rebalancing on the way back up
  }
  rebalance(ctx, n, parent, side);
  return true;
}

function search(ctx: BinaryCtx, k: number): boolean {
  let n = ctx.root();
  while (n >= 0) {
    ctx.line(L.searchStep);
    const c = ctx.step(n, k);
    if (c === 0) { ctx.line(L.found); ctx.found(n); return true; }
    n = ctx.child(n, c < 0 ? 0 : 1);
  }
  ctx.line(L.found);
  ctx.notFound();
  return false;
}

/** AVL tree: after every insert or delete, heights of the two subtrees of any node differ by at most 1. */
export const avl: TreeStructure = {
  id: 'avl', name: 'AVL tree', kind: 'binary',
  purpose: 'A BST that rotates nodes after each change so the two sides of every node differ in height by at most 1.',
  counters: [C_VISITS, C_ROTATIONS, C_CREATED],
  complexity: { search: 'O(log n)', insert: 'O(log n)', delete: 'O(log n)', space: 'O(n)' },
  pseudocode: code,
  specs: binarySpecs,
  run(rec, ops) {
    const ctx = createBinaryCtx(rec);
    ops.forEach((op, i) => {
      ctx.line(L.op);
      ctx.opStart(i, op.type, op.key);
      const ok = op.type === OP_INSERT ? insert(ctx, ctx.root(), -1, 0, op.key)
        : op.type === OP_DELETE ? remove(ctx, ctx.root(), -1, 0, op.key)
          : search(ctx, op.key);
      ctx.line(L.op);
      ctx.opEnd(i, ok);
    });
  },
  summarize: (_ops, st) => binarySummary(st, ['Small numbers beside nodes are balance factors (left height − right height).']),
};
