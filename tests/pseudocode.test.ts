import { describe, expect, it } from 'vitest';
import { listSorts } from '../src/core/registry';
import { generateInput, GENERATORS } from '../src/core/generators';
import { traceToTape } from '../src/core/Runner';
import { GRAPH_GENERATORS, generateGraph } from '../src/core/graph/generators';
import { listGraphAlgorithms, traceGraph } from '../src/core/graph/GraphRunner';
import { incompatibility } from '../src/algorithms/graphTypes';
import { generateDPInput, generatorsFor } from '../src/core/dp/generators';
import { listDPAlgorithms, traceDP } from '../src/core/dp/DPRunner';
import { generateOps, OPS_GENERATORS } from '../src/core/tree/ops';
import { OP_DELETE, OP_INSERT, OP_SEARCH, type Op } from '../src/core/tree/types';
import { listTreeStructures, traceTree } from '../src/core/tree/TreeRunner';
import { DSU_GENERATORS, generateDSU } from '../src/core/dsu/ops';
import { listDSUVariants, traceDSU } from '../src/core/dsu/DSURunner';
import { ARRAY_GENERATORS, generateArray, generateText, pickTarget, TEXT_GENERATORS } from '../src/core/search/inputs';
import { listSearchAlgorithms, traceSearch } from '../src/core/search/SearchRunner';
import type { Pseudocode } from '../src/pseudocode/pseudo';
import { generateMatrices, generateNumbers, generatePoints, NUMBER_GENERATORS, POINT_GENERATORS } from '../src/core/dc/inputs';
import { listDCAlgorithms, traceDC } from '../src/core/dc/DCRunner';

/**
 * The contract between an algorithm and its pseudocode, checked over a spread of inputs:
 *  - every step carries a line, and it is a step line (not a context line like a loop header);
 *  - every step line is reached by some input, so no line is dead text.
 */
function checkCoverage(name: string, code: Pseudocode, runs: Iterable<Int16Array>) {
  expect(code.lines.length, name).toBeGreaterThan(1);
  expect(code.stepped.length).toBe(code.lines.length);
  const hit = new Set<number>();
  let steps = 0;
  for (const lines of runs) {
    for (const l of lines) {
      steps++;
      if (!(l >= 0 && l < code.lines.length && code.stepped[l])) {
        throw new Error(`${name}: a step came from ${l < 0 ? 'no line' : `context line ${l}: "${code.lines[l]}"`}`);
      }
      hit.add(l);
    }
  }
  expect(steps, name).toBeGreaterThan(0);
  const missed = code.lines.filter((_, i) => code.stepped[i] && !hit.has(i));
  expect(missed, `${name}: step lines never reached`).toEqual([]);
}

describe('pseudocode covers every algorithm', () => {
  it.each(listSorts().map((a) => [a.name, a] as const))('sorting: %s', (name, algo) => {
    function* runs() {
      for (const g of GENERATORS) for (const n of [2, 3, 5, 40]) {
        const input = generateInput(g.id, n, 7);
        if (algo.kind === 'integer' && input.some((x) => !Number.isInteger(x))) continue;
        yield traceToTape(algo, input).tape.line;
      }
    }
    checkCoverage(name, algo.pseudocode, runs());
  });

  it.each(listGraphAlgorithms().map((a) => [a.name, a] as const))('graph: %s', (name, algo) => {
    function* runs() {
      for (const gen of GRAPH_GENERATORS) for (const n of [4, 12]) {
        const { graph } = generateGraph(gen.id, n, 3);
        if (incompatibility(algo, graph)) continue;
        yield traceGraph(algo, graph, 0).tape.line;
      }
    }
    checkCoverage(name, algo.pseudocode, runs());
  });

  it.each(listDPAlgorithms().map((a) => [a.name, a] as const))('dp: %s', (name, algo) => {
    function* runs() {
      for (const gen of generatorsFor(algo.kind)) for (const size of [1, 2, 6, 13]) {
        yield traceDP(algo, generateDPInput(gen.id, size, 5)).tape.line;
      }
    }
    checkCoverage(name, algo.pseudocode, runs());
  });

  it.each(listTreeStructures().map((s) => [s.name, s] as const))('trees: %s', (name, s) => {
    function* runs() {
      for (const gen of OPS_GENERATORS) for (const t of [2, 3]) for (const seed of [1, 2]) {
        yield traceTree(s, generateOps(gen.id, 120, seed), { t }).tape.line;
      }
      // the branches generated workloads never take: a duplicate insert, deleting or finding a missing key
      const edge: Op[] = [
        ...[50, 20, 80, 10, 30, 70, 90].map((key) => ({ type: OP_INSERT, key })),
        { type: OP_INSERT, key: 30 }, { type: OP_DELETE, key: 99 }, { type: OP_SEARCH, key: 99 }, { type: OP_DELETE, key: 5 },
      ] as Op[];
      for (const t of [2, 3]) yield traceTree(s, edge, { t }).tape.line;
    }
    checkCoverage(name, s.pseudocode, runs());
  });

  it.each(listDSUVariants().map((v) => [v.name, v] as const))('union-find: %s', (name, v) => {
    function* runs() {
      for (const gen of DSU_GENERATORS) for (const n of [3, 40]) {
        const w = generateDSU(gen.id, n, 2);
        yield traceDSU(v, w.n, w.ops).tape.line;
      }
    }
    checkCoverage(name, v.pseudocode, runs());
  });

  it.each(listSearchAlgorithms().map((a) => [a.name, a] as const))('searching: %s', (name, algo) => {
    function* runs() {
      if (algo.kind === 'array') {
        for (const gen of ARRAY_GENERATORS) for (const n of [1, 9, 200]) {
          const values = generateArray(gen.id, n, 4);
          for (const present of [true, false]) yield traceSearch(algo, { kind: 'array', values, target: pickTarget(values, present, 1) }).tape.line;
        }
      } else {
        for (const gen of TEXT_GENERATORS) for (const n of [3, 120]) yield traceSearch(algo, { kind: 'text', ...generateText(gen.id, n, 4) }).tape.line;
        yield traceSearch(algo, { kind: 'text', text: 'ab', pattern: 'abc' }).tape.line;
        yield traceSearch(algo, { kind: 'text', text: 'abcabcab', pattern: 'abcab' }).tape.line;
        yield traceSearch(algo, { kind: 'text', text: 'the cat sat on the mat with the hat', pattern: 'the' }).tape.line; // Rabin–Karp spurious hits need luck
      }
    }
    checkCoverage(name, algo.pseudocode, runs());
  });
});

describe('divide and conquer', () => {
  it.each(listDCAlgorithms().map((a) => [a.name, a] as const))('%s', (name, algo) => {
    function* runs() {
      if (algo.kind === 'numbers') for (const g of NUMBER_GENERATORS) for (const n of [1, 5, 12]) yield traceDC(algo, generateNumbers(g.id, n, 3)).tape.line;
      if (algo.kind === 'matrices') for (const n of [2, 4, 8]) for (const leaf of [1, 2]) yield traceDC(algo, generateMatrices('signed', n, leaf, 4)).tape.line;
      if (algo.kind === 'points') for (const g of POINT_GENERATORS) for (const n of [2, 3, 9, 80]) yield traceDC(algo, generatePoints(g.id, n, 6)).tape.line;
    }
    checkCoverage(name, algo.pseudocode, runs());
  });
});

describe('search engine views', () => {
  it('index build, intersection and PageRank steps all map to step lines, covering every one', async () => {
    const { DEFAULT_CORPUS_SOURCE, parseCorpus } = await import('../src/searchEngine/corpus');
    const { buildIndex } = await import('../src/searchEngine/index');
    const { buildEngine, search } = await import('../src/searchEngine/search');
    const pc = await import('../src/searchEngine/pseudocode');
    const parsed = parseCorpus(DEFAULT_CORPUS_SOURCE);
    if (!parsed.ok) throw new Error(parsed.error);
    const log: Parameters<typeof buildIndex>[1] = [];
    buildIndex(parsed.corpus.docs, log);
    checkCoverage('index', pc.INDEX_PSEUDOCODE, [Int16Array.from(log!.map(pc.indexLine))]);
    const engine = buildEngine(parsed.corpus);
    const steps = ['sorted array', 'search engine graph', 'graph search'].flatMap((q) => search(engine, q).intersection.steps);
    checkCoverage('intersection', pc.INTERSECT_PSEUDOCODE, [Int16Array.from(steps.map(pc.intersectLine))]);
    const last = engine.pagerank.iterations.length - 1;
    checkCoverage('pagerank', pc.PAGERANK_PSEUDOCODE, [Int16Array.from({ length: last }, (_, k) => pc.pagerankLine(k + 1, last, engine.pagerank.converged))]);
  });
});
