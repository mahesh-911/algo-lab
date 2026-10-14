import { C_EXAMINED, C_TREE, C_UPDATES, C_VISITED, DONE, UNSEEN } from '../../core/graph/types';
import type { GraphAlgorithm } from '../graphTypes';
import { MinHeap } from './heap';
import { fmtNum, treeWeight } from './summaries';

/** Lazy Prim: grow one tree from the start, always adding the cheapest edge leaving it. */
export const prim: GraphAlgorithm = {
  id: 'prim', name: 'Prim (MST)', purpose: 'Cheapest set of edges connecting the start’s component.',
  needs: { direction: 'undirected', weights: 'any' }, usesStart: true, counters: [C_VISITED, C_EXAMINED, C_UPDATES, C_TREE],
  complexity: { time: 'O(E log V)', space: 'O(V + E)' },
  run(ctx, s) {
    const heap = new MinHeap();
    ctx.discover(s, -1, -1, 0);
    heap.push(0, s);
    while (heap.size > 0) {
      const [key, u] = heap.pop();
      if (ctx.state(u) === DONE || key > ctx.dist(u)) { ctx.stale(u); continue; }
      ctx.visit(u);
      if (ctx.parentEdge(u) >= 0) ctx.treeEdge(ctx.parentEdge(u));
      for (let k = 0; k < ctx.degree(u); k++) {
        const { v, w, e } = ctx.edge(u, k);
        if (ctx.state(v) !== DONE && w < ctx.dist(v)) {
          ctx.relax(e, u, v, w, false); // dist = cheapest known edge into the tree
          if (ctx.state(v) === UNSEEN) ctx.discover(v);
          heap.push(w, v);
        }
      }
      ctx.finish(u);
    }
  },
  summarize(g, st) {
    const t = treeWeight(g, st);
    const spanned = t.edges + 1;
    return [
      `Tree spans ${spanned} of ${g.labels.length} nodes with ${t.edges} edges.`,
      `Total weight: ${fmtNum(t.weight)}.`,
      spanned < g.labels.length ? 'Some nodes are unreachable from the start; try Kruskal for the whole forest.' : '',
      'Distance column = cheapest edge connecting the node to the tree.',
    ].filter(Boolean);
  },
};
