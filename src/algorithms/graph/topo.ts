import { C_EXAMINED, C_PUSHES, C_VISITED, ORDER } from '../../core/graph/types';
import { pseudo } from '../../pseudocode/pseudo';
import type { GraphAlgorithm } from '../graphTypes';
import { orderLabels } from './summaries';

const { code, L } = pseudo({
  indeg: 'for each edge u → v: indegree[v] += 1',
  sources: 'queue ← every node with indegree 0',
  _loop: 'while queue is not empty',
  visit: '  u ← dequeue(queue); append u to the order',
  edge: '  for each edge u → v',
  ready: '    indegree[v] −= 1; if it is 0: enqueue(v)',
  finish: '  u is done',
  cycle: 'if the order is shorter than n: there is a cycle',
});

/** Kahn's algorithm: repeatedly take a node with no remaining incoming edges. */
export const topoSort: GraphAlgorithm = {
  id: 'topo', name: 'Topological sort', purpose: 'Orders nodes so every edge points forward (directed, acyclic).',
  needs: { direction: 'directed', weights: 'ignored' }, usesStart: false, counters: [C_VISITED, C_EXAMINED, C_PUSHES],
  complexity: { time: 'O(V + E)', space: 'O(V)' },
  pseudocode: code,
  run(ctx) {
    const indeg = new Int32Array(ctx.n);
    ctx.line(L.indeg);
    ctx.edgeList().forEach((edge, e) => { ctx.examineEdge(e); indeg[edge.v]++; });
    const queue: number[] = [];
    ctx.line(L.sources);
    for (let u = 0; u < ctx.n; u++) if (indeg[u] === 0) { ctx.discover(u); queue.push(u); }
    let out = 0;
    for (let head = 0; head < queue.length; head++) {
      const u = queue[head];
      ctx.line(L.visit);
      ctx.visit(u);
      ctx.output(u);
      out++;
      for (let k = 0; k < ctx.degree(u); k++) {
        ctx.line(L.edge);
        const { v, e } = ctx.edge(u, k);
        if (--indeg[v] === 0) { ctx.line(L.ready); ctx.discover(v, u, e); queue.push(v); }
      }
      ctx.line(L.finish);
      ctx.finish(u);
    }
    ctx.line(L.cycle);
    if (out < ctx.n) ctx.cycle(ctx.n - out);
  },
  summarize(g, st) {
    const n = Math.max(0, st[ORDER][0]);
    if (n < g.labels.length) {
      return [`Cycle found: only ${n} of ${g.labels.length} nodes could be ordered.`, 'The unvisited nodes are on or behind a cycle, so no topological order exists.', n ? `Partial order: ${orderLabels(g, st)}` : ''].filter(Boolean);
    }
    return [`Order: ${orderLabels(g, st)}`];
  },
};
