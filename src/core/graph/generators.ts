import { mulberry32, type Rng } from '../generators';
import type { Edge, Graph } from './types';

export type LayoutKind = 'force' | 'grid' | 'layered' | 'circle';

export interface GraphGenerator {
  id: string;
  name: string;
  directed: boolean;
  layout: LayoutKind;
  /** Hint shown next to the node-count field. */
  note?: string;
  generate(n: number, rng: Rng): { graph: Graph; positions?: { x: number; y: number }[] };
}

export const MAX_GRAPH_NODES = 2000;
export const MAX_GRAPH_EDGES = 20_000;

const randInt = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

export function defaultLabels(n: number): string[] {
  return Array.from({ length: n }, (_, i) => (n <= 26 ? String.fromCharCode(65 + i) : String(i)));
}

/** Collects edges without duplicates or self-loops. */
class EdgeSet {
  readonly edges: Edge[] = [];
  private seen = new Set<string>();
  constructor(private readonly directed: boolean) {}
  add(u: number, v: number, w: number): boolean {
    if (u === v) return false;
    const key = this.directed || u < v ? `${u},${v}` : `${v},${u}`;
    if (this.seen.has(key)) return false;
    this.seen.add(key);
    this.edges.push({ u, v, w });
    return true;
  }
  get size() { return this.edges.length; }
}

function connectedRandom(n: number, extra: number, rng: Rng, maxW: number, offset = 0, set = new EdgeSet(false)): EdgeSet {
  for (let i = 1; i < n; i++) set.add(offset + randInt(rng, 0, i - 1), offset + i, randInt(rng, 1, maxW));
  const room = (n * (n - 1)) / 2 - (n - 1);
  const target = Math.min(extra, room);
  for (let tries = 0, added = 0; added < target && tries < target * 20 + 20; tries++) {
    if (set.add(offset + randInt(rng, 0, n - 1), offset + randInt(rng, 0, n - 1), randInt(rng, 1, maxW))) added++;
  }
  return set;
}

const graph = (n: number, edges: Edge[], directed: boolean): Graph => ({ labels: defaultLabels(n), edges, directed, weighted: true });

function dagEdges(n: number, rng: Rng): EdgeSet {
  const set = new EdgeSet(true);
  for (let i = 1; i < n; i++) {
    const parents = Math.min(i, randInt(rng, 1, 2));
    for (let p = 0; p < parents; p++) set.add(randInt(rng, Math.max(0, i - 6), i - 1), i, randInt(rng, 1, 9));
  }
  return set;
}

export const GRAPH_GENERATORS: GraphGenerator[] = [
  {
    id: 'sparse', name: 'Random (sparse)', directed: false, layout: 'force',
    generate: (n, rng) => ({ graph: graph(n, connectedRandom(n, Math.floor(n / 2), rng, 20).edges, false) }),
  },
  {
    id: 'dense', name: 'Random (dense)', directed: false, layout: 'force',
    generate: (n, rng) => ({ graph: graph(n, connectedRandom(n, Math.floor((n * (n - 1)) / 6), rng, 20).edges, false) }),
  },
  {
    id: 'grid', name: 'Grid', directed: false, layout: 'grid',
    generate: (n, rng) => {
      const cols = Math.max(1, Math.round(Math.sqrt(n)));
      const set = new EdgeSet(false);
      for (let i = 0; i < n; i++) {
        if ((i + 1) % cols !== 0 && i + 1 < n) set.add(i, i + 1, randInt(rng, 1, 9));
        if (i + cols < n) set.add(i, i + cols, randInt(rng, 1, 9));
      }
      const rows = Math.ceil(n / cols);
      const positions = Array.from({ length: n }, (_, i) => ({
        x: cols === 1 ? 0.5 : (i % cols) / (cols - 1), y: rows === 1 ? 0.5 : Math.floor(i / cols) / (rows - 1),
      }));
      return { graph: graph(n, set.edges, false), positions };
    },
  },
  {
    id: 'tree', name: 'Tree', directed: false, layout: 'layered',
    generate: (n, rng) => {
      const set = new EdgeSet(false);
      for (let i = 1; i < n; i++) set.add(randInt(rng, Math.max(0, Math.floor((i - 1) / 2) - 1), i - 1), i, randInt(rng, 1, 9));
      return { graph: graph(n, set.edges, false) };
    },
  },
  {
    id: 'dag', name: 'DAG (directed, no cycles)', directed: true, layout: 'layered',
    generate: (n, rng) => ({ graph: graph(n, dagEdges(n, rng).edges, true) }),
  },
  {
    id: 'cyclic', name: 'Directed with cycles', directed: true, layout: 'layered',
    generate: (n, rng) => {
      const set = dagEdges(n, rng);
      // A back-edge u→v only makes a cycle if a path v ⇝ u exists, so walk real edges backwards from u to find v.
      const incoming: number[][] = Array.from({ length: n }, () => []);
      for (const { u, v } of set.edges) incoming[v].push(u);
      const back = Math.max(1, Math.floor(n / 6));
      for (let b = 0, tries = 0; b < back && n > 1 && tries < 200; tries++) {
        const u = randInt(rng, 1, n - 1);
        let v = u;
        for (let hops = randInt(rng, 1, 4); hops > 0 && incoming[v].length > 0; hops--) v = incoming[v][randInt(rng, 0, incoming[v].length - 1)];
        if (v !== u && (v !== 0 || n < 4) && set.add(u, v, randInt(rng, 1, 9))) b++;
      }
      return { graph: graph(n, set.edges, true) };
    },
  },
  {
    id: 'disconnected', name: 'Disconnected (3 parts)', directed: false, layout: 'force',
    generate: (n, rng) => {
      const set = new EdgeSet(false);
      const sizes = [Math.ceil(n / 3), Math.ceil((n - Math.ceil(n / 3)) / 2)];
      sizes.push(n - sizes[0] - sizes[1]);
      let offset = 0;
      for (const size of sizes) { if (size > 0) connectedRandom(size, Math.floor(size / 3), rng, 15, offset, set); offset += size; }
      return { graph: graph(n, set.edges, false) };
    },
  },
  {
    id: 'complete', name: 'Complete', directed: false, layout: 'circle', note: 'every pair connected',
    generate: (n, rng) => {
      const set = new EdgeSet(false);
      for (let u = 0; u < n; u++) for (let v = u + 1; v < n; v++) set.add(u, v, randInt(rng, 1, 30));
      return { graph: graph(n, set.edges, false) };
    },
  },
];

export function getGraphGenerator(id: string): GraphGenerator {
  const g = GRAPH_GENERATORS.find((x) => x.id === id);
  if (!g) throw new Error(`Unknown graph type "${id}"`);
  return g;
}

/** Largest n for which this generator stays within the edge limit. */
export function maxNodesFor(id: string): number {
  if (id === 'complete') return Math.floor((1 + Math.sqrt(1 + 8 * MAX_GRAPH_EDGES)) / 2);
  if (id === 'dense') return Math.floor((1 + Math.sqrt(1 + 6 * MAX_GRAPH_EDGES)) / 2) - 1;
  return MAX_GRAPH_NODES;
}

export function generateGraph(id: string, n: number, seed: number) {
  const gen = getGraphGenerator(id);
  const size = Math.max(1, Math.min(n, maxNodesFor(id)));
  return { ...gen.generate(size, mulberry32(seed)), layout: gen.layout };
}
