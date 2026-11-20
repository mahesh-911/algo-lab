import { generateInput } from '../core/generators';
import { getSort } from '../core/registry';
import { countSort, numberOptions } from '../core/Runner';
import { generateGraph } from '../core/graph/generators';
import { countGraph, getGraphAlgorithm } from '../core/graph/GraphRunner';
import { generateDPInput } from '../core/dp/generators';
import { countDP, getDPAlgorithm } from '../core/dp/DPRunner';
import { C_CALLS, C_FILLS, C_LOOKUPS } from '../core/dp/types';
import { generateOps } from '../core/tree/ops';
import { countTree, getTreeStructure } from '../core/tree/TreeRunner';
import { C_VISITS } from '../core/tree/types';
import { generateDSU } from '../core/dsu/ops';
import { countDSU, getDSUVariant } from '../core/dsu/DSURunner';
import { C_HOPS } from '../core/dsu/types';
import { generateArray, generateText } from '../core/search/inputs';
import { countSearch, getSearchAlgorithm } from '../core/search/SearchRunner';
import { C_CMP, C_HASH, type SearchInput } from '../core/search/types';
import { countDC, getDCAlgorithm } from '../core/dc/DCRunner';
import { generateMatrices, generateNumbers, generatePoints } from '../core/dc/inputs';

/**
 * "Measure growth": run the lab's counting mode at a few sizes and see which growth rate fits.
 * Counting operations rather than timing them makes the result exact and repeatable.
 */

export type GrowthId = '1' | 'log n' | 'n' | 'n log n' | 'n^1.585' | 'n²' | 'n^2.807' | 'n³' | 'φⁿ';

export interface GrowthClass { id: GrowthId; label: string; f: (n: number) => number }
export const GROWTH: GrowthClass[] = [
  { id: '1', label: 'O(1)', f: () => 1 },
  { id: 'log n', label: 'O(log n)', f: (n) => Math.log2(n) },
  { id: 'n', label: 'O(n)', f: (n) => n },
  { id: 'n log n', label: 'O(n log n)', f: (n) => n * Math.log2(n) },
  { id: 'n^1.585', label: 'O(n^1.585)', f: (n) => n ** Math.log2(3) },
  { id: 'n²', label: 'O(n²)', f: (n) => n * n },
  { id: 'n^2.807', label: 'O(n^2.807)', f: (n) => n ** Math.log2(7) },
  { id: 'n³', label: 'O(n³)', f: (n) => n * n * n },
  { id: 'φⁿ', label: 'O(φⁿ)', f: (n) => 1.618033988749895 ** n },
];

export interface Point { n: number; count: number }

export interface Fit { best: GrowthClass; ranking: { growth: GrowthClass; error: number }[] }

/**
 * Picks the growth rate whose shape matches the points best. For each candidate f, count ≈ c·f(n)
 * means log(count) − log(f(n)) should be the same at every size; the candidate whose differences
 * vary least wins (the constant c is free, so only the shape matters).
 */
export function fitGrowth(points: Point[], candidates: GrowthClass[] = GROWTH): Fit {
  const usable = points.filter((p) => p.count > 0 && p.n > 1);
  if (usable.length < 2) throw new Error('Need at least two sizes with a non-zero count.');
  const ranking = candidates.map((growth) => {
    const d = usable.map((p) => Math.log(p.count) - Math.log(growth.f(p.n)));
    const mean = d.reduce((s, x) => s + x, 0) / d.length;
    return { growth, error: Math.sqrt(d.reduce((s, x) => s + (x - mean) ** 2, 0) / d.length) };
  }).sort((a, b) => a.error - b.error);
  return { best: ranking[0].growth, ranking };
}

export interface MeasureSpec {
  id: string;
  entryId: string;          // the cheat-sheet entry it measures
  label: string;            // short name of the experiment
  input: string;            // what is fed in
  counted: string;          // what is counted
  sizes: number[];
  expected: GrowthId;       // what the measurement should show (asserted by tests)
  note?: string;            // when the measurement differs from the Big-O on the sheet, why
  run(n: number): number;
}

const SEED = 7;
const sortSteps = (algoId: string, gen: string) => (n: number) => {
  const r = countSort(getSort(algoId), generateInput(gen, n, SEED), numberOptions);
  return r.metrics.comparisons + r.metrics.writes;
};
const graphWork = (algoId: string, gen: string) => (n: number) => {
  const { graph } = generateGraph(gen, n, SEED);
  return countGraph(getGraphAlgorithm(algoId), graph, 0).counters.reduce((s, x) => s + x, 0);
};
const dpWork = (algoId: string, gen: string, counter: number) => (n: number) =>
  countDP(getDPAlgorithm(algoId), generateDPInput(gen, n, SEED)).counters[counter];
const treePerOp = (id: string, gen: string) => (n: number) =>
  countTree(getTreeStructure(id), generateOps(gen, n, SEED), { t: 3 }).counters[C_VISITS] / n;
const dsuPerOp = (id: string, gen: string) => (n: number) => {
  const w = generateDSU(gen, n, SEED);
  return countDSU(getDSUVariant(id), w.n, w.ops).counters[C_HOPS] / w.ops.length;
};

const searchWork = (id: string, make: (n: number) => SearchInput, counter = C_CMP) => (n: number) => countSearch(getSearchAlgorithm(id), make(n)).counters[counter];
const textOf = (gen: string) => (n: number): SearchInput => ({ kind: 'text', ...generateText(gen, n, SEED) });
const TEXT_SIZES = [500, 1000, 2000, 4000];

const SORT_SIZES = [200, 400, 800, 1600];
const SORT_COUNTED = 'comparisons + array writes';
const GRAPH_SIZES = [250, 500, 1000, 2000];
const GRAPH_COUNTED = 'every counted event: nodes visited, edges examined, updates, pushes';

export const MEASUREMENTS: MeasureSpec[] = [
  { id: 'bubble-random', entryId: 'bubble-sort', label: 'Random input', input: 'random numbers', counted: SORT_COUNTED, sizes: SORT_SIZES, expected: 'n²', run: sortSteps('bubble', 'random') },
  { id: 'bubble-sorted', entryId: 'bubble-sort', label: 'Already sorted (best case)', input: 'sorted numbers', counted: SORT_COUNTED, sizes: SORT_SIZES, expected: 'n', run: sortSteps('bubble', 'sorted') },
  { id: 'insertion-random', entryId: 'insertion-sort', label: 'Random input', input: 'random numbers', counted: SORT_COUNTED, sizes: SORT_SIZES, expected: 'n²', run: sortSteps('insertion', 'random') },
  { id: 'insertion-sorted', entryId: 'insertion-sort', label: 'Already sorted (best case)', input: 'sorted numbers', counted: SORT_COUNTED, sizes: SORT_SIZES, expected: 'n', run: sortSteps('insertion', 'sorted') },
  { id: 'selection-sorted', entryId: 'selection-sort', label: 'Already sorted: still quadratic', input: 'sorted numbers', counted: SORT_COUNTED, sizes: SORT_SIZES, expected: 'n²', run: sortSteps('selection', 'sorted') },
  { id: 'merge-random', entryId: 'merge-sort', label: 'Random input', input: 'random numbers', counted: SORT_COUNTED, sizes: SORT_SIZES, expected: 'n log n', run: sortSteps('merge', 'random') },
  { id: 'quick-random', entryId: 'quick-sort', label: 'Random input', input: 'random numbers', counted: SORT_COUNTED, sizes: SORT_SIZES, expected: 'n log n', run: sortSteps('quick', 'random') },
  { id: 'heap-random', entryId: 'heap-sort', label: 'Random input', input: 'random numbers', counted: SORT_COUNTED, sizes: SORT_SIZES, expected: 'n log n', run: sortSteps('heap', 'random') },
  {
    id: 'counting-random', entryId: 'counting-sort', label: 'Random input, values 1..n', input: 'random numbers from 1 to n', counted: SORT_COUNTED,
    sizes: SORT_SIZES, expected: 'n', run: sortSteps('counting', 'random'),
    note: 'Here k (the value range) grows with n, so O(n + k) is O(n).',
  },
  {
    id: 'linear-absent', entryId: 'linear-search', label: 'Target not in the array', input: 'sorted random numbers, missing target', counted: 'comparisons',
    sizes: [1000, 2000, 4000, 8000], expected: 'n', run: searchWork('linear', (n) => ({ kind: 'array', values: generateArray('distinct', n, SEED), target: 0 })),
  },
  {
    id: 'binary-absent', entryId: 'binary-search', label: 'Target not in the array', input: 'sorted random numbers, missing target', counted: 'comparisons',
    sizes: [1000, 2000, 4000, 8000, 16000], expected: 'log n', run: searchWork('binary', (n) => ({ kind: 'array', values: generateArray('distinct', n, SEED), target: 0 })),
  },
  {
    id: 'naive-growing', entryId: 'naive-string', label: 'aaaa\u2026 with a pattern half as long', input: 'n \u00d7 a, pattern a\u2026ab of length n/2', counted: 'character comparisons',
    sizes: [24, 48, 96, 192], expected: 'n²', // the pattern limit is 100 characters
    run: searchWork('naive', (n) => ({ kind: 'text', text: 'a'.repeat(n), pattern: 'a'.repeat(n / 2 - 1) + 'b' })),
    note: 'The pattern grows with the text (m = n/2), so O(n \u00b7 m) shows up as O(n\u00b2).',
  },
  {
    id: 'kmp-worst-naive', entryId: 'kmp', label: 'Naive search\u2019s worst case', input: 'n \u00d7 a, pattern aaaaaaab', counted: 'character comparisons',
    sizes: TEXT_SIZES, expected: 'n', run: searchWork('kmp', textOf('worst-naive')),
    note: 'The pattern length is fixed here, so O(n + m) is linear in n.',
  },
  {
    id: 'horspool-prose', entryId: 'horspool', label: 'English text', input: 'English text, pattern \u201csearch\u201d', counted: 'character comparisons',
    sizes: TEXT_SIZES, expected: 'n', run: searchWork('horspool', textOf('prose')),
    note: 'Fewer comparisons than characters (it skips), but still proportional to n.',
  },
  {
    id: 'rabin-karp-dna', entryId: 'rabin-karp', label: 'Random DNA', input: 'random ACGT text, 8-letter pattern', counted: 'hash updates',
    sizes: TEXT_SIZES, expected: 'n', run: searchWork('rabin-karp', textOf('dna'), C_HASH),
    note: 'One rolling-hash update per alignment; with the pattern length fixed, O(n + m) is linear in n.',
  },
  {
    id: 'karatsuba-digits', entryId: 'karatsuba', label: 'Random n-digit numbers', input: 'two random n-digit numbers', counted: 'single-digit multiplications',
    sizes: [8, 16, 32, 64], expected: 'n^1.585', run: (n) => countDC(getDCAlgorithm('karatsuba'), generateNumbers('random', n, SEED)).muls,
  },
  {
    id: 'strassen-muls', entryId: 'strassen', label: 'Random matrices, recursing down to 1×1', input: 'two random n×n matrices', counted: 'scalar multiplications',
    sizes: [2, 4, 8, 16], expected: 'n^2.807', run: (n) => countDC(getDCAlgorithm('strassen'), generateMatrices('digits', n, 1, SEED)).muls,
  },
  {
    id: 'closest-uniform', entryId: 'closest-pair', label: 'Uniform random points', input: 'n random points in a square', counted: 'distances computed',
    sizes: [50, 100, 200, 400], expected: 'n', run: (n) => countDC(getDCAlgorithm('closest-pair'), generatePoints('uniform', n, SEED)).dists,
    note: 'Distance computations grow about linearly: a few per point. The n log n comes from splitting and merging the points by y, which isn\u2019t counted here.',
  },
  {
    id: 'bfs-sparse', entryId: 'bfs', label: 'Sparse random graph', input: 'connected graph with about 1.5 edges per node', counted: GRAPH_COUNTED,
    sizes: GRAPH_SIZES, expected: 'n', run: graphWork('bfs', 'sparse'), note: 'With E proportional to V, O(V + E) is linear in the number of nodes.',
  },
  {
    id: 'dfs-sparse', entryId: 'dfs', label: 'Sparse random graph', input: 'connected graph with about 1.5 edges per node', counted: GRAPH_COUNTED,
    sizes: GRAPH_SIZES, expected: 'n', run: graphWork('dfs', 'sparse'), note: 'With E proportional to V, O(V + E) is linear in the number of nodes.',
  },
  {
    id: 'topo-dag', entryId: 'topo-sort', label: 'Random DAG', input: 'directed acyclic graph', counted: GRAPH_COUNTED,
    sizes: GRAPH_SIZES, expected: 'n', run: graphWork('topo', 'dag'), note: 'Linear in V + E, and the generated DAGs have E proportional to V.',
  },
  {
    id: 'dijkstra-sparse', entryId: 'dijkstra', label: 'Sparse random graph', input: 'connected weighted graph', counted: GRAPH_COUNTED,
    sizes: GRAPH_SIZES, expected: 'n',
    run: graphWork('dijkstra', 'sparse'),
    note: 'Measures as linear because the lab counts one event per heap push or pop, not the log V sift steps inside the heap. The log factor is real but uncounted.',
  },
  {
    id: 'kruskal-sparse', entryId: 'kruskal', label: 'Sparse random graph', input: 'connected weighted graph', counted: GRAPH_COUNTED,
    sizes: GRAPH_SIZES, expected: 'n',
    run: graphWork('kruskal', 'sparse'),
    note: 'Measures as linear because sorting the edges isn’t counted, only the edge decisions. The sort is where the E log E comes from.',
  },
  {
    id: 'fib-naive', entryId: 'fib-naive', label: 'Plain recursion', input: 'n', counted: 'recursive calls',
    sizes: [10, 13, 16, 19, 22], expected: 'φⁿ', run: dpWork('fib-naive', 'fib', C_CALLS),
  },
  { id: 'fib-memo', entryId: 'fib-memo', label: 'Memoized', input: 'n', counted: 'recursive calls', sizes: [100, 200, 400, 800], expected: 'n', run: dpWork('fib-memo', 'fib', C_CALLS) },
  { id: 'lcs-dna', entryId: 'lcs', label: 'Random DNA strings', input: 'two strings of length about n', counted: 'table cells filled', sizes: [25, 50, 100, 200], expected: 'n²', run: dpWork('lcs', 'dna', C_FILLS), note: 'Both strings grow with n (m \u2248 n), so O(m \u00b7 n) shows up as O(n\u00b2).' },
  { id: 'edit-dna', entryId: 'edit-distance', label: 'Random DNA strings', input: 'two strings of length about n', counted: 'table cells filled', sizes: [25, 50, 100, 200], expected: 'n²', run: dpWork('edit', 'dna', C_FILLS), note: 'Both strings grow with n (m \u2248 n), so O(m \u00b7 n) shows up as O(n\u00b2).' },
  {
    id: 'knapsack-items', entryId: 'knapsack', label: 'Random items', input: 'n items; capacity grows with n', counted: 'table lookups', sizes: [20, 40, 80, 160], expected: 'n²',
    run: dpWork('knapsack', 'items', C_LOOKUPS), note: 'Capacity W grows with the number of items here, so O(n · W) shows up as O(n²).',
  },
  {
    id: 'coins-us', entryId: 'coin-change', label: 'Coins 1, 5, 10, 25', input: 'amount A', counted: 'table cells filled', sizes: [200, 400, 800, 1600], expected: 'n',
    run: dpWork('coins', 'coins-us', C_FILLS), note: 'With a fixed set of coins, O(A · c) is linear in the amount.',
  },
  {
    id: 'bst-sorted', entryId: 'bst', label: 'Sorted inserts (worst case)', input: 'n sorted inserts', counted: 'nodes visited per operation',
    sizes: [100, 200, 400, 800], expected: 'n', run: treePerOp('bst', 'sorted'),
  },
  {
    id: 'bst-random', entryId: 'bst', label: 'Random inserts', input: 'n random inserts', counted: 'nodes visited per operation',
    sizes: [250, 500, 1000, 2000], expected: 'log n', run: treePerOp('bst', 'random'),
  },
  {
    id: 'avl-sorted', entryId: 'avl', label: 'Sorted inserts', input: 'n sorted inserts', counted: 'nodes visited per operation',
    sizes: [250, 500, 1000, 2000], expected: 'log n', run: treePerOp('avl', 'sorted'),
  },
  {
    id: 'btree-random', entryId: 'btree', label: 'Random inserts, t = 3', input: 'n random inserts', counted: 'nodes visited per operation',
    sizes: [250, 500, 1000, 2000], expected: 'log n', run: treePerOp('btree', 'random'),
  },
  {
    id: 'dsu-naive-chain', entryId: 'union-find', label: 'No optimizations, chain then finds', input: 'unions that build a chain, then repeated finds', counted: 'pointer hops per operation',
    sizes: [100, 200, 400, 800], expected: 'n', run: dsuPerOp('dsu-naive', 'chain'),
    note: 'This is the unoptimized variant, to show why the optimizations matter.',
  },
  {
    id: 'dsu-both-chain', entryId: 'union-find', label: 'Rank + path compression, same workload', input: 'unions that build a chain, then repeated finds', counted: 'pointer hops per operation',
    sizes: [100, 200, 400, 800], expected: '1', run: dsuPerOp('dsu-both', 'chain'),
    note: 'α(n) is at most 4 for any n you will ever meet, so it measures as constant.',
  },
];

export const measurementsFor = (entryId: string) => MEASUREMENTS.filter((m) => m.entryId === entryId);
export const getMeasurement = (id: string) => {
  const m = MEASUREMENTS.find((x) => x.id === id);
  if (!m) throw new Error(`Unknown measurement "${id}"`);
  return m;
};
export const growthById = (id: GrowthId) => GROWTH.find((g) => g.id === id)!;

export interface MeasureResult { id: string; points: Point[]; fit: GrowthId }
export function runMeasurement(id: string): MeasureResult {
  const m = getMeasurement(id);
  const points = m.sizes.map((n) => ({ n, count: m.run(n) }));
  return { id, points, fit: fitGrowth(points).best.id };
}
