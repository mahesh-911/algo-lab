import { C_EXAMINED, C_PUSHES, C_UPDATES, C_VISITED, DONE, UNSEEN } from '../../core/graph/types';
import type { GraphAlgorithm } from '../graphTypes';
import { MinHeap } from './heap';
import { farthest, fmtNum, reached } from './summaries';

/** Lazy-deletion Dijkstra with a binary heap. */
export const dijkstra: GraphAlgorithm = {
  id: 'dijkstra', name: 'Dijkstra', purpose: 'Shortest weighted distance from the start (weights ≥ 0).',
  needs: { direction: 'any', weights: 'nonnegative' }, usesStart: true, counters: [C_VISITED, C_EXAMINED, C_UPDATES, C_PUSHES],
  complexity: { time: 'O((V + E) log V)', space: 'O(V + E)' },
  run(ctx, s) {
    const heap = new MinHeap();
    ctx.discover(s, -1, -1, 0);
    heap.push(0, s);
    while (heap.size > 0) {
      const [d, u] = heap.pop();
      if (ctx.state(u) === DONE || d > ctx.dist(u)) { ctx.stale(u); continue; }
      ctx.visit(u);
      for (let k = 0; k < ctx.degree(u); k++) {
        const { v, w, e } = ctx.edge(u, k);
        const nd = ctx.dist(u) + w;
        if (ctx.state(v) !== DONE && nd < ctx.dist(v)) {
          ctx.relax(e, u, v, nd);
          if (ctx.state(v) === UNSEEN) ctx.discover(v);
          heap.push(nd, v);
        }
      }
      ctx.finish(u);
    }
  },
  summarize(g, st) {
    const f = farthest(st);
    return [
      `Reached ${reached(g, st)} of ${g.labels.length} nodes.`,
      f ? `Farthest: ${g.labels[f.node]} at distance ${fmtNum(f.d)}.` : '',
      'Highlighted edges form the shortest-path tree.',
    ].filter(Boolean);
  },
};
