import { C_EXAMINED, C_PUSHES, C_VISITED, ORDER, UNSEEN } from '../../core/graph/types';
import type { GraphAlgorithm } from '../graphTypes';
import { orderLabels } from './summaries';

/** Iterative (explicit stack), so deep graphs can't overflow the call stack. */
export const dfs: GraphAlgorithm = {
  id: 'dfs', name: 'Depth-first search', purpose: 'Goes as deep as possible before backtracking.',
  needs: { direction: 'any', weights: 'ignored' }, usesStart: true, counters: [C_VISITED, C_EXAMINED, C_PUSHES],
  complexity: { time: 'O(V + E)', space: 'O(V)' },
  run(ctx, s) {
    const stackNode = [s], stackNext = [0];
    ctx.discover(s, -1, -1, 0);
    ctx.visit(s);
    ctx.output(s);
    while (stackNode.length > 0) {
      const top = stackNode.length - 1;
      const u = stackNode[top];
      if (stackNext[top] < ctx.degree(u)) {
        const { v, e } = ctx.edge(u, stackNext[top]++);
        if (ctx.state(v) === UNSEEN) {
          ctx.discover(v, u, e, ctx.dist(u) + 1);
          ctx.visit(v);
          ctx.output(v);
          stackNode.push(v); stackNext.push(0);
        }
      } else {
        ctx.finish(u);
        stackNode.pop(); stackNext.pop();
        if (stackNode.length > 0) ctx.backtrack(stackNode[stackNode.length - 1]);
      }
    }
  },
  summarize(g, st) {
    const n = Math.max(0, st[ORDER][0]);
    return [`Reached ${n} of ${g.labels.length} nodes.`, `Discovery order: ${orderLabels(g, st)}`, 'Distances shown are depths in the DFS tree, not shortest paths.'];
  },
};
