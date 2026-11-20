import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { mulberry32 } from '../src/core/generators';
import { getSort } from '../src/core/registry';
import { getGraphAlgorithm } from '../src/core/graph/GraphRunner';
import { getDPAlgorithm } from '../src/core/dp/DPRunner';
import { getTreeStructure } from '../src/core/tree/TreeRunner';
import { getDSUVariant } from '../src/core/dsu/DSURunner';
import { getSearchAlgorithm } from '../src/core/search/SearchRunner';
import { getDCAlgorithm } from '../src/core/dc/DCRunner';
import { ENGINE_VIEWS } from '../src/persist/labState';
import { ENTRIES, entryById, GROUPS } from '../src/reference/complexity';
import { fitGrowth, GROWTH, MEASUREMENTS, runMeasurement, type GrowthId } from '../src/reference/measure';
import { matchesQuery } from '../src/reference/search';
import { CONCEPT_QUESTIONS, drawQuestion, makeQuiz, questionBank, recordAnswer, statsSummary, weightOf } from '../src/reference/quiz';

describe('complexity data', () => {
  it('ids are unique and every group has entries', () => {
    expect(new Set(ENTRIES.map((e) => e.id)).size).toBe(ENTRIES.length);
    for (const g of GROUPS) expect(ENTRIES.some((e) => e.group === g), g).toBe(true);
  });

  it('every entry has guidance, and every cost is written as Big-O', () => {
    for (const e of ENTRIES) {
      expect(e.when.length, e.id).toBeGreaterThan(20);
      expect(e.gotcha.length, e.id).toBeGreaterThan(20);
      const costs = e.kind === 'algo' ? [e.best, e.avg, e.worst, e.space] : [...e.ops.flatMap((o) => [o.cost, o.worst ?? o.cost]), e.space];
      for (const c of costs) expect(c, e.id).toMatch(/O\(.+\)/);
    }
  });

  it('every lab link opens something that exists', () => {
    const resolvers: Record<string, (id: string) => unknown> = {
      sorting: getSort, graph: getGraphAlgorithm, dp: getDPAlgorithm, trees: getTreeStructure, dsu: getDSUVariant, search: getSearchAlgorithm, dc: getDCAlgorithm,
      engine: (id: string) => { if (!ENGINE_VIEWS.some((v) => v.id === id)) throw new Error(id); },
    };
    const linked = ENTRIES.filter((e) => e.lab);
    expect(linked.length).toBeGreaterThan(20);
    for (const e of linked) expect(() => resolvers[e.lab!.category](e.lab!.id), e.id).not.toThrow();
  });

  it('sorting properties agree with the lab implementations', () => {
    for (const e of ENTRIES) {
      if (e.kind !== 'algo' || e.group !== 'Sorting' || !e.lab) continue;
      const algo = getSort(e.lab.id);
      expect(algo.stable, `${e.id} stable`).toBe(e.stable);
      expect(algo.inPlace, `${e.id} in place`).toBe(e.inPlace);
    }
  });
});

describe('fitGrowth', () => {
  const sizes = [100, 200, 400, 800, 1600];
  it.each(GROWTH.filter((g) => g.id !== 'φⁿ').map((g) => [g.id, g] as const))('recognises exact %s data, even with a constant factor and ±5% noise', (_id, g) => {
    fc.assert(fc.property(fc.double({ min: 0.01, max: 1000, noNaN: true }), fc.array(fc.double({ min: -0.05, max: 0.05, noNaN: true }), { minLength: 5, maxLength: 5 }), (c, noise) => {
      const points = sizes.map((n, i) => ({ n, count: c * g.f(n) * (1 + noise[i]) }));
      expect(fitGrowth(points).best.id).toBe(g.id);
    }), { numRuns: 100 });
  });

  it('recognises exponential growth', () => {
    expect(fitGrowth([10, 14, 18, 22].map((n) => ({ n, count: 3 * 1.618 ** n }))).best.id).toBe('φⁿ');
  });

  it('needs two usable points', () => {
    expect(() => fitGrowth([{ n: 10, count: 5 }])).toThrow();
    expect(() => fitGrowth([{ n: 10, count: 0 }, { n: 20, count: 0 }])).toThrow();
  });
});

describe('measurements', () => {
  it('each points at a real entry, uses increasing sizes, and explains what it counts', () => {
    expect(new Set(MEASUREMENTS.map((m) => m.id)).size).toBe(MEASUREMENTS.length);
    for (const m of MEASUREMENTS) {
      expect(entryById(m.entryId), m.id).toBeDefined();
      expect(m.sizes.length).toBeGreaterThanOrEqual(4);
      for (let i = 1; i < m.sizes.length; i++) expect(m.sizes[i]).toBeGreaterThan(m.sizes[i - 1]);
      expect(m.counted.length).toBeGreaterThan(5);
    }
  });

  it.each(MEASUREMENTS.map((m) => [m.id, m.expected] as const))('%s measures as %s', (id, expected: GrowthId) => {
    const r = runMeasurement(id);
    expect(r.fit).toBe(expected);
    expect(r.points.every((p) => p.count > 0)).toBe(true);
  });

  it('a measurement that disagrees with the sheet explains why', () => {
    const bigO = (s: string) => s.replace(/\s/g, '');
    for (const m of MEASUREMENTS) {
      const e = entryById(m.entryId)!;
      const sheet = e.kind === 'algo' ? [e.best, e.avg, e.worst] : e.ops.flatMap((o) => [o.cost, o.worst ?? o.cost]);
      const label = GROWTH.find((g) => g.id === m.expected)!.label;
      if (!sheet.map(bigO).includes(bigO(label)) && !m.label.includes('per operation') && !m.counted.includes('per operation')) {
        expect(m.note, `${m.id} shows ${label} but the sheet says ${sheet.join(', ')}`).toBeTruthy();
      }
    }
  });
});

describe('quiz', () => {
  const bank = questionBank();

  it('covers every cheat-sheet entry and has the concept questions', () => {
    const covered = new Set(bank.map((t) => t.entryId));
    for (const e of ENTRIES) expect(covered.has(e.id), e.id).toBe(true);
    expect(CONCEPT_QUESTIONS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(bank.map((t) => t.id)).size).toBe(bank.length);
  });

  it('no template lists an answer as both right and wrong, and each has three wrong answers', () => {
    for (const t of bank) {
      expect(t.correct.length, t.id).toBeGreaterThan(0);
      expect(new Set(t.wrong.filter((w) => !t.correct.includes(w))).size, t.id).toBeGreaterThanOrEqual(3);
      for (const c of t.correct) expect(t.wrong, t.id).not.toContain(c);
    }
  });

  it('equivalent bounds never appear as each other’s distractors', () => {
    for (const t of bank) {
      if (t.correct.includes('O(E log E)')) expect(t.wrong).not.toContain('O(E log V)');
      if (t.correct.includes('O(E log V)')) expect(t.wrong).not.toContain('O(E log E)');
      if (t.correct.includes('O(α(n))')) expect(t.wrong).not.toContain('O(1)');
    }
  });

  it('every drawn question has 4 distinct options and exactly one right answer, for any seed', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 2 ** 31 - 1 }), (seed) => {
      const rng = mulberry32(seed);
      for (const t of bank) {
        const q = drawQuestion(t, rng);
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.options.filter((o) => t.correct.includes(o))).toHaveLength(1);
        expect(t.correct).toContain(q.options[q.answer]);
      }
    }), { numRuns: 50 });
  });

  it('right answers land in every position (no giveaway)', () => {
    const positions = [0, 0, 0, 0];
    for (let seed = 0; seed < 20; seed++) for (const q of makeQuiz({ count: 20, seed })) positions[q.answer]++;
    for (const p of positions) expect(p).toBeGreaterThan(60);
  });

  it('is reproducible, picks distinct questions and respects filters', () => {
    expect(makeQuiz({ count: 10, seed: 42 })).toEqual(makeQuiz({ count: 10, seed: 42 }));
    const q = makeQuiz({ count: 15, seed: 1, groups: ['Sorting'] });
    expect(q).toHaveLength(15);
    expect(new Set(q.map((x) => x.id)).size).toBe(15);
    expect(q.every((x) => x.group === 'Sorting')).toBe(true);
    expect(makeQuiz({ count: 500, seed: 1, groups: ['Graphs'] }).length).toBe(questionBank().filter((t) => t.group === 'Graphs').length);
    const only = ['concept:build-heap', 'concept:topo-cycle'];
    expect(makeQuiz({ count: 10, seed: 3, only }).map((x) => x.id).sort()).toEqual(only.sort());
  });

  it('weights missed questions above unseen above mastered, and picks them more often', () => {
    expect(weightOf({ seen: 2, wrong: 2 })).toBeGreaterThan(weightOf(undefined));
    expect(weightOf(undefined)).toBeGreaterThan(weightOf({ seen: 5, wrong: 0 }));
    const target = 'concept:lower-bound';
    let stats = {};
    for (const t of bank) stats = recordAnswer(stats, t.id, t.id !== target);
    let hits = 0;
    for (let seed = 0; seed < 200; seed++) if (makeQuiz({ count: 10, seed, stats }).some((x) => x.id === target)) hits++;
    // uniform would pick it about 10/bank.length of the time; five times the weight should be far more
    expect(hits / 200).toBeGreaterThan(2.5 * (10 / bank.length));
  });

  it('summarises stats', () => {
    let stats = recordAnswer({}, 'concept:build-heap', false);
    stats = recordAnswer(stats, 'concept:build-heap', true);
    stats = recordAnswer(stats, 'concept:log-base', true);
    stats = recordAnswer(stats, 'gone-from-bank', false);
    const s = statsSummary(stats);
    expect(s).toMatchObject({ total: bank.length, seen: 2, answered: 3, correctRate: 2 / 3 });
    expect(s.weakest.map((t) => t.id)).toEqual(['concept:build-heap']);
  });
});

describe('cheat-sheet search', () => {
  const ids = (q: string) => ENTRIES.filter((e) => matchesQuery(e, q)).map((e) => e.id);
  it('matches word starts, so "stable" finds the stable sorts but not the unstable ones', () => {
    const stable = ids('stable');
    for (const id of ['merge-sort', 'insertion-sort', 'counting-sort', 'timsort']) expect(stable).toContain(id);
    for (const id of ['quick-sort', 'heap-sort', 'selection-sort']) expect(stable).not.toContain(id);
    expect(ids('unstable')).toContain('quick-sort');
  });
  it('needs every word, ignores case, and tolerates regex characters', () => {
    expect(ids('HEAP')).toContain('binary-heap');
    expect(ids('shortest negative')).toEqual(expect.arrayContaining(['bellman-ford']));
    expect(ids('shortest negative')).not.toContain('bfs');
    expect(() => ids('(n log n')).not.toThrow();
    expect(ids('')).toHaveLength(ENTRIES.length);
  });
});
