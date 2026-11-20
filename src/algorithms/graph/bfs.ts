import { C_EXAMINED, C_PUSHES, C_VISITED, UNSEEN } from '../../core/graph/types';
import { pseudo } from '../../pseudocode/pseudo';
import type { GraphAlgorithm } from '../graphTypes';
import { farthest, orderLabels, reached } from './summaries';

const { code, L } = pseudo({
  start: 'mark s seen; dist[s] ← 0; queue ← [s]',
  _loop: 'while queue is not empty',
  visit: '  u ← dequeue(queue)',
  edge: '  for each edge u → v',
  discover: '    if v not seen: mark v seen; dist[v] ← dist[u] + 1; enqueue(v)',
  finish: '  u is done',
});

export const bfs: GraphAlgorithm = {
  id: 'bfs', name: 'Breadth-first search', purpose: 'Fewest edges from the start to every reachable node.',
  needs: { direction: 'any', weights: 'ignored' }, usesStart: true, counters: [C_VISITED, C_EXAMINED, C_PUSHES],
  complexity: { time: 'O(V + E)', space: 'O(V)' },
  pseudocode: code,
  run(ctx, s) {
    const queue = [s];
    ctx.line(L.start);
    ctx.discover(s, -1, -1, 0);
    for (let head = 0; head < queue.length; head++) {
      const u = queue[head];
      ctx.line(L.visit);
      ctx.visit(u);
      ctx.output(u);
      for (let k = 0; k < ctx.degree(u); k++) {
        ctx.line(L.edge);
        const { v, e } = ctx.edge(u, k);
        if (ctx.state(v) === UNSEEN) {
          ctx.line(L.discover);
          ctx.discover(v, u, e, ctx.dist(u) + 1);
          queue.push(v);
        }
      }
      ctx.line(L.finish);
      ctx.finish(u);
    }
  },
  summarize(g, st) {
    const f = farthest(st);
    return [
      `Reached ${reached(g, st)} of ${g.labels.length} nodes.`,
      f ? `Farthest: ${g.labels[f.node]}, ${f.d} edge${f.d === 1 ? '' : 's'} away.` : '',
      `Visit order: ${orderLabels(g, st)}`,
    ].filter(Boolean);
  },
};
