import { createBinaryCtx, type Side } from '../../core/tree/BinaryContext';
import { binarySpecs, C_CREATED, C_VISITS, OP_DELETE, OP_INSERT } from '../../core/tree/types';
import type { TreeStructure } from '../treeTypes';
import { binarySummary } from './binarySummary';

/** Plain binary search tree: no rebalancing, so the shape depends entirely on insertion order. */
export const bst: TreeStructure = {
  id: 'bst', name: 'Binary search tree', kind: 'binary',
  purpose: 'Smaller keys go left, larger go right. No rebalancing: insertion order decides the shape.',
  counters: [C_VISITS, C_CREATED],
  complexity: { search: 'O(h): O(log n) to O(n)', insert: 'O(h)', delete: 'O(h)', space: 'O(n)' },
  specs: binarySpecs,
  run(rec, ops) {
    const ctx = createBinaryCtx(rec);
    ops.forEach((op, i) => {
      ctx.opStart(i, op.type, op.key);
      const k = op.key;
      // walk down, remembering the parent link
      let parent = -1, side: Side = 0, n = ctx.root();
      while (n >= 0) {
        const c = ctx.step(n, k);
        if (c === 0) break;
        parent = n; side = c < 0 ? 0 : 1; n = ctx.child(n, side);
      }
      if (op.type === OP_INSERT) {
        if (n >= 0) { ctx.duplicate(n); ctx.opEnd(i, false); return; }
        ctx.create(k, parent, side);
        ctx.opEnd(i, true);
        return;
      }
      if (n < 0) { ctx.notFound(); ctx.opEnd(i, false); return; }
      ctx.found(n);
      if (op.type === OP_DELETE) {
        if (ctx.left(n) < 0 || ctx.right(n) < 0) {
          ctx.remove(n, parent, side, ctx.left(n) >= 0 ? ctx.left(n) : ctx.right(n));
        } else {
          // two children: copy the in-order successor's key here, then remove the successor
          let sp = n, sside: Side = 1, s = ctx.right(n);
          ctx.succ(s);
          while (ctx.left(s) >= 0) { sp = s; sside = 0; s = ctx.left(s); ctx.succ(s); }
          ctx.setKey(n, ctx.key(s));
          ctx.remove(s, sp, sside, ctx.right(s));
        }
      }
      ctx.opEnd(i, true);
    });
  },
  summarize: (_ops, st) => binarySummary(st),
};
