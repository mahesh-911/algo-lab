import { C_EXAMINED, C_PUSHES, C_VISITED, ORDER, UNSEEN } from '../../core/graph/types';
import { pseudo } from '../../pseudocode/pseudo';
import type { GraphAlgorithm } from '../graphTypes';
import { orderLabels } from './summaries';

const { code, L } = pseudo({
  start: 'mark s seen and visit it; stack ← [s]',
  _loop: 'while stack is not empty',
  _top: '  u ← top of stack',
  edge: '  if u has an unexplored edge u → v',
  discover: '    if v not seen: mark v seen, visit it, push v   // go deeper',
  finish: '  else: pop u, it is done',
  backtrack: '    back to the node below it on the stack',
});

/** Iterative (explicit stack), so deep graphs can't overflow the call stack. */
export const dfs: GraphAlgorithm = {
  id: 'dfs', name: 'Depth-first search', purpose: 'Goes as deep as possible before backtracking.',
  needs: { direction: 'any', weights: 'ignored' }, usesStart: true, counters: [C_VISITED, C_EXAMINED, C_PUSHES],
  complexity: { time: 'O(V + E)', space: 'O(V)' },
  pseudocode: code,
  run(ctx, s) {
    const stackNode = [s], stackNext = [0];
    ctx.line(L.start);
    ctx.discover(s, -1, -1, 0);
    ctx.visit(s);
    ctx.output(s);
    while (stackNode.length > 0) {
      const top = stackNode.length - 1;
      const u = stackNode[top];
      if (stackNext[top] < ctx.degree(u)) {
        ctx.line(L.edge);
        const { v, e } = ctx.edge(u, stackNext[top]++);
        if (ctx.state(v) === UNSEEN) {
          ctx.line(L.discover);
          ctx.discover(v, u, e, ctx.dist(u) + 1);
          ctx.visit(v);
          ctx.output(v);
          stackNode.push(v); stackNext.push(0);
        }
      } else {
        ctx.line(L.finish);
        ctx.finish(u);
        stackNode.pop(); stackNext.pop();
        ctx.line(L.backtrack);
        if (stackNode.length > 0) ctx.backtrack(stackNode[stackNode.length - 1]);
      }
    }
  },
  summarize(g, st) {
    const n = Math.max(0, st[ORDER][0]);
    return [`Reached ${n} of ${g.labels.length} nodes.`, `Discovery order: ${orderLabels(g, st)}`, 'Distances shown are depths in the DFS tree, not shortest paths.'];
  },
};
