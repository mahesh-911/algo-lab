import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { incompatibility } from '../src/algorithms/graphTypes';
import { EventTape, initialState, Recorder } from '../src/core/engine/EventTape';
import { buildEventCheckpoints, EventTimeline } from '../src/core/engine/EventTimeline';
import { generateGraph, GRAPH_GENERATORS } from '../src/core/graph/generators';
import { countGraph, getGraphAlgorithm, traceGraph } from '../src/core/graph/GraphRunner';
import { parseGraph } from '../src/core/graph/parseGraph';
import {
  adjacency, COUNTERS, DIST, E_TREE, EDGE_STATE, ORDER, PARENT, stateSpecs, type Edge, type Graph,
} from '../src/core/graph/types';
import { buildGraph, runGraphTraceJob } from '../src/viz/graph/graphTraceJob';

// ---------- independent reference implementations ----------

function refBfs(g: Graph, s: number): number[] {
  const adj = adjacency(g), d = g.labels.map(() => Infinity);
  d[s] = 0;
  const q = [s];
  for (let h = 0; h < q.length; h++) for (const { v } of adj[q[h]]) if (d[v] === Infinity) { d[v] = d[q[h]] + 1; q.push(v); }
  return d;
}

/** Bellman-Ford: O(VE), shares no code with the Dijkstra under test. */
function refShortest(g: Graph, s: number): number[] {
  const d = g.labels.map(() => Infinity);
  d[s] = 0;
  for (let i = 0; i < g.labels.length; i++) {
    for (const { u, v, w } of g.edges) {
      if (d[u] + w < d[v]) d[v] = d[u] + w;
      if (!g.directed && d[v] + w < d[u]) d[u] = d[v] + w;
    }
  }
  return d;
}

/** O(V²) matrix Prim over every component: minimum spanning forest weight. */
function refForestWeight(g: Graph): number {
  const n = g.labels.length, W = Array.from({ length: n }, () => new Array<number>(n).fill(Infinity));
  for (const { u, v, w } of g.edges) if (u !== v && w < W[u][v]) { W[u][v] = w; W[v][u] = w; }
  const inTree = new Array<boolean>(n).fill(false), key = new Array<number>(n).fill(Infinity);
  let total = 0;
  for (let it = 0; it < n; it++) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!inTree[i] && (u < 0 || key[i] < key[u])) u = i;
    if (key[u] !== Infinity) total += key[u]; // Infinity => starts a new component
    inTree[u] = true;
    for (let v = 0; v < n; v++) if (!inTree[v] && W[u][v] < key[v]) key[v] = W[u][v];
  }
  return total;
}

function hasCycle(g: Graph): boolean {
  const adj = adjacency(g), color = new Uint8Array(g.labels.length);
  const visit = (u: number): boolean => {
    color[u] = 1;
    for (const { v } of adj[u]) if (color[v] === 1 || (color[v] === 0 && visit(v))) return true;
    color[u] = 2;
    return false;
  };
  return g.labels.some((_, u) => color[u] === 0 && visit(u));
}

const treeEdges = (st: Float64Array[]) => Array.from(st[EDGE_STATE]).reduce<number[]>((acc, s, e) => (s === E_TREE ? [...acc, e] : acc), []);
const order = (st: Float64Array[]) => Array.from(st[ORDER].subarray(1, 1 + Math.max(0, st[ORDER][0])));
const run = (id: string, g: Graph, s = 0) => traceGraph(getGraphAlgorithm(id), g, s).state;

// ---------- random graphs ----------

const graphArb = (opts: { directed?: boolean; minW?: number; maxW?: number } = {}) =>
  fc.integer({ min: 1, max: 12 }).chain((n) =>
    fc.record({
      n: fc.constant(n),
      directed: opts.directed === undefined ? fc.boolean() : fc.constant(opts.directed),
      edges: fc.array(fc.record({ u: fc.nat(n - 1), v: fc.nat(n - 1), w: fc.integer({ min: opts.minW ?? 0, max: opts.maxW ?? 20 }) }), { maxLength: 30 }),
      start: fc.nat(n - 1),
    }).map(({ n, directed, edges, start }) => ({
      g: { labels: Array.from({ length: n }, (_, i) => String(i)), edges: edges as Edge[], directed, weighted: true } as Graph,
      start,
    })));

const RUNS = { numRuns: 400 };

describe('graph algorithms vs reference implementations', () => {
  it('BFS: hop distances, a valid BFS tree, and visit order by distance', () => {
    fc.assert(fc.property(graphArb(), ({ g, start }) => {
      const st = run('bfs', g, start), ref = refBfs(g, start);
      expect(Array.from(st[DIST])).toEqual(ref);
      const reached = ref.filter(Number.isFinite).length;
      expect(treeEdges(st)).toHaveLength(reached - 1);
      const ord = order(st);
      expect(ord).toHaveLength(reached);
      for (let i = 1; i < ord.length; i++) expect(ref[ord[i - 1]]).toBeLessThanOrEqual(ref[ord[i]]);
    }), RUNS);
  });

  it('DFS: reaches exactly the reachable nodes; parents are discovered first and adjacent', () => {
    fc.assert(fc.property(graphArb(), ({ g, start }) => {
      const st = run('dfs', g, start), ref = refBfs(g, start);
      const ord = order(st);
      expect(new Set(ord)).toEqual(new Set(ref.flatMap((d, u) => (Number.isFinite(d) ? [u] : []))));
      const pos = new Map(ord.map((u, i) => [u, i]));
      for (const v of ord) {
        if (v === start) continue;
        const p = st[PARENT][v];
        expect(pos.get(p)!).toBeLessThan(pos.get(v)!);
        expect(adjacency(g)[p].some((inc) => inc.v === v)).toBe(true);
      }
      expect(treeEdges(st)).toHaveLength(ord.length - 1);
    }), RUNS);
  });

  it('Dijkstra: distances equal Bellman-Ford; tree edges form a shortest-path tree', () => {
    fc.assert(fc.property(graphArb(), ({ g, start }) => {
      const st = run('dijkstra', g, start), ref = refShortest(g, start);
      expect(Array.from(st[DIST])).toEqual(ref);
      const tree = treeEdges(st);
      expect(tree).toHaveLength(ref.filter(Number.isFinite).length - 1);
      for (const e of tree) {
        const { u, v, w } = g.edges[e];
        const [from, to] = st[PARENT][v] === u && ref[u] + w === ref[v] ? [u, v] : [v, u];
        expect(st[PARENT][to]).toBe(from);
        expect(ref[from] + w).toBe(ref[to]);
      }
    }), RUNS);
  });

  it('Topological sort: valid order on acyclic graphs, cycle reported otherwise', () => {
    fc.assert(fc.property(graphArb({ directed: true }), ({ g }) => {
      const st = run('topo', g), ord = order(st);
      if (hasCycle(g)) {
        expect(ord.length).toBeLessThan(g.labels.length);
      } else {
        expect(ord).toHaveLength(g.labels.length);
        const pos = new Map(ord.map((u, i) => [u, i]));
        for (const { u, v } of g.edges) expect(pos.get(u)!).toBeLessThan(pos.get(v)!);
      }
    }), RUNS);
  });

  it('Kruskal: minimum spanning forest weight (negative weights too) and no cycles', () => {
    fc.assert(fc.property(graphArb({ directed: false, minW: -10 }), ({ g }) => {
      const st = run('kruskal', g), tree = treeEdges(st);
      expect(tree.reduce((s, e) => s + g.edges[e].w, 0)).toBe(refForestWeight(g));
      const components = g.labels.length - tree.length;
      const comps = new Set(g.labels.map((_, u) => Math.min(...refBfs(g, u).flatMap((d, v) => (Number.isFinite(d) ? [v] : [])))));
      expect(components).toBe(comps.size);
    }), RUNS);
  });

  it('Prim: spans the start’s component with minimum weight, equal to Kruskal on connected graphs', () => {
    fc.assert(fc.property(graphArb({ directed: false, minW: -10 }), ({ g, start }) => {
      const st = run('prim', g, start), tree = treeEdges(st);
      const comp = refBfs(g, start).flatMap((d, v) => (Number.isFinite(d) ? [v] : []));
      expect(tree).toHaveLength(comp.length - 1);
      const idx = new Map(comp.map((u, i) => [u, i]));
      const sub: Graph = { ...g, labels: comp.map(String), edges: g.edges.filter((e) => idx.has(e.u)).map((e) => ({ u: idx.get(e.u)!, v: idx.get(e.v)!, w: e.w })) };
      expect(tree.reduce((s, e) => s + g.edges[e].w, 0)).toBe(refForestWeight(sub));
    }), RUNS);
  });
});

describe('graph engine', () => {
  const ALGOS = ['bfs', 'dfs', 'dijkstra', 'topo', 'prim', 'kruskal'];
  const graphFor = (id: string) => buildGraph({ kind: 'generated', generatorId: id === 'topo' ? 'dag' : 'sparse', n: 40, seed: 9 });

  it.each(ALGOS)('%s: timeline replay (random access) matches the recorded final state and counters', (id) => {
    const g = graphFor(id);
    const algo = getGraphAlgorithm(id);
    const { tape, state } = traceGraph(algo, g, 0);
    const t = new EventTape(tape);
    const tl = new EventTimeline(t, buildEventCheckpoints(initialState(stateSpecs(g)), t, COUNTERS, 500), COUNTERS);
    const end = tl.frameAt(tl.length);
    end.state.forEach((arr, i) => expect(Array.from(arr)).toEqual(Array.from(state[i])));
    expect(Array.from(end.counters)).toEqual(Array.from(countGraph(algo, g, 0).counters));
    // jump around and compare with sequential replay
    const seq = initialState(stateSpecs(g));
    const snapshots = [seq.map((a) => a.slice())];
    for (let k = 0; k < t.length; k++) { t.apply(seq, k); snapshots.push(seq.map((a) => a.slice())); }
    for (const k of [t.length, 0, Math.floor(t.length / 3), 1, t.length - 1, Math.floor(t.length / 2)]) {
      tl.frameAt(k).state.forEach((arr, i) => expect(Array.from(arr), `step ${k}`).toEqual(Array.from(snapshots[k][i])));
    }
  });

  it('recorder replays exactly across many buffer growths (regression: 300+ node graphs)', () => {
    const specs = [{ name: 'x', size: 50, init: 0 }];
    const rec = new Recorder(specs);
    for (let k = 0; k < 100_000; k++) {
      rec.event(k % 7, k);
      for (let j = 0; j < k % 3; j++) rec.write(0, (k + j) % 50, k);
    }
    const t = new EventTape(rec.finish());
    const replay = initialState(specs);
    for (let k = 0; k < t.length; k++) t.apply(replay, k);
    expect(Array.from(replay[0])).toEqual(Array.from(rec.state[0]));
    expect(t.data.writeStart[t.length]).toBe(t.data.wArr.length);
  });

  it.each(['bfs', 'dijkstra', 'prim', 'kruskal'])('%s on 2,000-node graphs: replayed final state equals the real result', (id) => {
    for (const generatorId of ['grid', 'sparse']) {
      const g = buildGraph({ kind: 'generated', generatorId, n: 2000, seed: 7 });
      const { tape, state } = traceGraph(getGraphAlgorithm(id), g, 0);
      const t = new EventTape(tape);
      const tl = new EventTimeline(t, buildEventCheckpoints(initialState(stateSpecs(g)), t, COUNTERS), COUNTERS);
      tl.frameAt(tl.length).state.forEach((arr, i) => expect(Array.from(arr), `${generatorId} array ${i}`).toEqual(Array.from(state[i])));
    }
  });

  it('refuses incompatible graphs with a helpful message', () => {
    const undirected = parseGraph('A B 1\nB C 2', false);
    const directed = parseGraph('A B 1\nB C 2', true);
    const negative = parseGraph('A B -1', false);
    if (!undirected.ok || !directed.ok || !negative.ok) throw new Error('parse failed');
    expect(incompatibility(getGraphAlgorithm('topo'), undirected.graph)).toMatch(/directed/);
    expect(incompatibility(getGraphAlgorithm('prim'), directed.graph)).toMatch(/undirected/);
    expect(incompatibility(getGraphAlgorithm('dijkstra'), negative.graph)).toMatch(/non-negative.*-1/);
    expect(incompatibility(getGraphAlgorithm('kruskal'), negative.graph)).toBeNull();
    const job = runGraphTraceJob({ id: 1, algorithmId: 'topo', start: 0, source: { kind: 'custom', graph: undirected.graph, version: 1 } });
    expect(job.ok).toBe(false);
    if (!job.ok) expect(job.graph?.labels).toEqual(['A', 'B', 'C']); // graph still shown alongside the error
  });

  it('a 2,000-node path does not overflow the stack in DFS', () => {
    const n = 2000;
    const g: Graph = { labels: Array.from({ length: n }, (_, i) => String(i)), edges: Array.from({ length: n - 1 }, (_, i) => ({ u: i, v: i + 1, w: 1 })), directed: false, weighted: false };
    expect(order(run('dfs', g))).toHaveLength(n);
  });
});

describe('graph generators', () => {
  it.each(GRAPH_GENERATORS.map((g) => g.id))('%s: valid, deterministic, laid out in [0,1]', (id) => {
    for (const n of [1, 2, 5, 30, 150]) {
      const a = buildGraph({ kind: 'generated', generatorId: id, n, seed: 4 });
      const b = buildGraph({ kind: 'generated', generatorId: id, n, seed: 4 });
      expect(a).toEqual(b);
      const N = a.labels.length;
      const keys = new Set<string>();
      for (const { u, v } of a.edges) {
        expect(u).not.toBe(v);
        expect(u < N && v < N && u >= 0 && v >= 0).toBe(true);
        const k = a.directed || u < v ? `${u},${v}` : `${v},${u}`;
        expect(keys.has(k)).toBe(false);
        keys.add(k);
      }
      expect(a.positions).toHaveLength(N);
      for (const p of a.positions!) expect(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1).toBe(true);
    }
  });

  it('DAG has no cycles; "with cycles" has at least one; connected types are connected', () => {
    for (const n of [2, 3, 5, 8, 12, 20, 40, 100]) for (let seed = 0; seed < 25; seed++) {
      expect(hasCycle(generateGraph('dag', n, seed).graph)).toBe(false);
      expect(hasCycle(generateGraph('cyclic', n, seed).graph), `cyclic n=${n} seed=${seed}`).toBe(true);
    }
    for (const seed of [1, 2, 3, 4, 5]) {
      for (const id of ['sparse', 'dense', 'grid', 'tree', 'complete']) {
        expect(refBfs(generateGraph(id, 40, seed).graph, 0).every(Number.isFinite), id).toBe(true);
      }
      expect(refBfs(generateGraph('disconnected', 40, seed).graph, 0).every(Number.isFinite)).toBe(false);
    }
  });
});

describe('parseGraph', () => {
  it('accepts the documented formats', () => {
    const r = parseGraph('# my graph\nA B 4\nB, C, 2.5\nC -> D\nD - A 1e1\nE\n\n', false);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.labels).toEqual(['A', 'B', 'C', 'D', 'E']);
    expect(r.graph.edges).toEqual([{ u: 0, v: 1, w: 4 }, { u: 1, v: 2, w: 2.5 }, { u: 2, v: 3, w: 1 }, { u: 3, v: 0, w: 10 }]);
    expect(r.graph.weighted).toBe(true);
    expect(parseGraph('A B\nB C', true)).toMatchObject({ ok: true, graph: { weighted: false, directed: true } });
  });

  it('reports problems with the line number', () => {
    expect(parseGraph('A B 1\nB C x', false)).toMatchObject({ ok: false, error: expect.stringMatching(/line 2.*"x"/) });
    expect(parseGraph('A B 1 2', false)).toMatchObject({ ok: false, error: expect.stringMatching(/line 1/) });
    expect(parseGraph('# nothing\n', false).ok).toBe(false);
  });
});
