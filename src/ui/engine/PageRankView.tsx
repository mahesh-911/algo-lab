import { useMemo } from 'react';
import { initialState } from '../../core/engine/EventTape';
import { layoutGraph } from '../../core/graph/layout';
import { DIST, DONE, FRONTIER, NODE_STATE, stateSpecs, UNSEEN, type Graph } from '../../core/graph/types';
import type { Doc } from '../../searchEngine/corpus';
import type { PageRankResult } from '../../searchEngine/pagerank';
import { GraphView } from '../../viz/graph/GraphView';

export function linkGraph(docs: readonly Doc[]): Graph {
  const g: Graph = {
    labels: docs.map((d) => d.title),
    edges: docs.flatMap((d) => d.links.map((v) => ({ u: d.id, v, w: 1 }))),
    directed: true, weighted: false,
  };
  return { ...g, positions: layoutGraph(g, 'force') };
}

/** The graph lab's view, with each page's rank (as a percentage) above it: the top page amber, above-average pages blue. */
export function PageRankView({ graph, pr, cursor }: { graph: Graph; pr: PageRankResult; cursor: number }) {
  const ranks = pr.iterations[Math.min(cursor, pr.iterations.length - 1)];
  const state = useMemo(() => {
    const st = initialState(stateSpecs(graph));
    const n = ranks.length, top = ranks.reduce((b, x, i) => (x > ranks[b] ? i : b), 0);
    for (let u = 0; u < n; u++) {
      st[DIST][u] = Math.round(ranks[u] * 1000) / 10;
      st[NODE_STATE][u] = cursor > 0 && u === top ? FRONTIER : ranks[u] > 1 / n + 1e-12 ? DONE : UNSEEN;
    }
    return st;
  }, [graph, ranks, cursor]);
  return <GraphView frame={{ graph, state, event: undefined, start: -1 }} />;
}
