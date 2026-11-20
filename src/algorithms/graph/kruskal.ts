import { C_EXAMINED, C_REJECTED, C_TREE, DONE } from '../../core/graph/types';
import { pseudo } from '../../pseudocode/pseudo';
import type { GraphAlgorithm } from '../graphTypes';
import { fmtNum, treeWeight } from './summaries';

const { code, L } = pseudo({
  _sort: 'sort the edges by weight   // not animated',
  _uf: 'every node starts in its own set (union-find)',
  _loop: 'for each edge u – v, cheapest first, until n − 1 are chosen',
  examine: '  look at u – v',
  reject: '  if find(u) = find(v): skip   // it would close a cycle',
  tree: '  union(u, v); add u – v to the tree',
  finish: '  u and v are now in the tree',
});

/** Edges in weight order; keep an edge unless it would close a cycle (union-find). */
export const kruskal: GraphAlgorithm = {
  id: 'kruskal', name: 'Kruskal (MST)', purpose: 'Cheapest set of edges connecting every component.',
  needs: { direction: 'undirected', weights: 'any' }, usesStart: false, counters: [C_EXAMINED, C_TREE, C_REJECTED],
  complexity: { time: 'O(E log E)', space: 'O(V + E)' },
  pseudocode: code,
  run(ctx) {
    const edges = ctx.edgeList();
    const order = edges.map((_, e) => e).sort((x, y) => edges[x].w - edges[y].w || x - y); // sorting isn't visualized
    const parent = Int32Array.from({ length: ctx.n }, (_, i) => i);
    const rank = new Uint8Array(ctx.n);
    const find = (x: number): number => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    let added = 0;
    for (const e of order) {
      if (added === ctx.n - 1) break;
      const { u, v } = edges[e];
      ctx.line(L.examine);
      ctx.examineEdge(e);
      const ru = find(u), rv = find(v);
      if (ru === rv) { ctx.line(L.reject); ctx.rejectEdge(e); continue; }
      if (rank[ru] < rank[rv]) parent[ru] = rv;
      else if (rank[ru] > rank[rv]) parent[rv] = ru;
      else { parent[rv] = ru; rank[ru]++; }
      ctx.line(L.tree);
      ctx.treeEdge(e);
      added++;
      ctx.line(L.finish);
      if (ctx.state(u) !== DONE) ctx.finish(u);
      if (ctx.state(v) !== DONE) ctx.finish(v);
    }
  },
  summarize(g, st) {
    const t = treeWeight(g, st);
    const components = g.labels.length - t.edges;
    return [
      components > 1 ? `Spanning forest: ${components} separate trees, ${t.edges} edges.` : `Spanning tree with ${t.edges} edges.`,
      `Total weight: ${fmtNum(t.weight)}.`,
    ];
  },
};
