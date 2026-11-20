import { createBinaryCtx, type Side } from '../../core/tree/BinaryContext';
import { binarySpecs, C_CREATED, C_VISITS, OP_DELETE, OP_INSERT } from '../../core/tree/types';
import { pseudo } from '../../pseudocode/pseudo';
import type { TreeStructure } from '../treeTypes';
import { binarySummary } from './binarySummary';

const { code, L } = pseudo({
  op: 'for each operation: insert, delete or search key k',
  step: '  walk down from the root: left if k < key, right if k > key',
  _stop: '  stop at k, or at the empty spot where k would go',
  _ins: '  insert:',
  dup: '    if k is already there: nothing to do',
  create: '    else: hang a new node for k in the empty spot',
  _other: '  search or delete:',
  notFound: '    if the spot is empty: k is not in the tree',
  found: '    found k',
  removeEasy: '    delete, at most one child: let the child take the node\'s place',
  succ: '    delete, two children: walk to the smallest key in the right subtree',
  copy: '      copy that successor key into this node',
  removeSucc: '      unlink the successor (it has no left child)',
});

/** Plain binary search tree: no rebalancing, so the shape depends entirely on insertion order. */
export const bst: TreeStructure = {
  id: 'bst', name: 'Binary search tree', kind: 'binary',
  purpose: 'Smaller keys go left, larger go right. No rebalancing: insertion order decides the shape.',
  counters: [C_VISITS, C_CREATED],
  complexity: { search: 'O(h): O(log n) to O(n)', insert: 'O(h)', delete: 'O(h)', space: 'O(n)' },
  pseudocode: code,
  specs: binarySpecs,
  run(rec, ops) {
    const ctx = createBinaryCtx(rec);
    ops.forEach((op, i) => {
      ctx.line(L.op);
      ctx.opStart(i, op.type, op.key);
      const k = op.key;
      // walk down, remembering the parent link
      let parent = -1, side: Side = 0, n = ctx.root();
      ctx.line(L.step);
      while (n >= 0) {
        const c = ctx.step(n, k);
        if (c === 0) break;
        parent = n; side = c < 0 ? 0 : 1; n = ctx.child(n, side);
      }
      if (op.type === OP_INSERT) {
        if (n >= 0) { ctx.line(L.dup); ctx.duplicate(n); ctx.line(L.op); ctx.opEnd(i, false); return; }
        ctx.line(L.create);
        ctx.create(k, parent, side);
        ctx.line(L.op);
        ctx.opEnd(i, true);
        return;
      }
      if (n < 0) { ctx.line(L.notFound); ctx.notFound(); ctx.line(L.op); ctx.opEnd(i, false); return; }
      ctx.line(L.found);
      ctx.found(n);
      if (op.type === OP_DELETE) {
        if (ctx.left(n) < 0 || ctx.right(n) < 0) {
          ctx.line(L.removeEasy);
          ctx.remove(n, parent, side, ctx.left(n) >= 0 ? ctx.left(n) : ctx.right(n));
        } else {
          // two children: copy the in-order successor's key here, then remove the successor
          let sp = n, sside: Side = 1, s = ctx.right(n);
          ctx.line(L.succ);
          ctx.succ(s);
          while (ctx.left(s) >= 0) { sp = s; sside = 0; s = ctx.left(s); ctx.succ(s); }
          ctx.line(L.copy);
          ctx.setKey(n, ctx.key(s));
          ctx.line(L.removeSucc);
          ctx.remove(s, sp, sside, ctx.right(s));
        }
      }
      ctx.line(L.op);
      ctx.opEnd(i, true);
    });
  },
  summarize: (_ops, st) => binarySummary(st),
};
