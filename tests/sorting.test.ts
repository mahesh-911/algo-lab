import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { listSorts, getSort } from '../src/core/registry';
import { GENERATORS, generateInput } from '../src/core/generators';
import { countSort, numberOptions, StepLimitError, timeSort, traceSort, traceToTape, type RunOptions } from '../src/core/Runner';
import { StepTape } from '../src/core/StepTape';
import { applyStep, Timeline } from '../src/core/Timeline';

const ALGOS = listSorts();
const SIZES = [0, 1, 2, 3, 7, 64, 500];
const sortedCopy = (a: number[]) => a.slice().sort((x, y) => x - y);

describe.each(ALGOS.map((a) => [a.name, a] as const))('%s', (_name, algo) => {
  it('sorts every generator at every size', () => {
    for (const g of GENERATORS) {
      for (const n of SIZES) {
        const input = generateInput(g.id, n, 1234);
        const { final, sorted } = countSort(algo, input, numberOptions);
        expect(sorted, `${g.id} n=${n}`).toBe(true);
        expect(final, `${g.id} n=${n}`).toEqual(sortedCopy(input));
      }
    }
  });

  it('sorts arbitrary integer arrays (property test)', () => {
    fc.assert(fc.property(fc.array(fc.integer({ min: -1000, max: 1000 }), { maxLength: 200 }), (input) => {
      expect(countSort(algo, input, numberOptions).final).toEqual(sortedCopy(input));
    }), { numRuns: 200 });
  });

  it('does not mutate its input', () => {
    const input = generateInput('random', 100, 7);
    const copy = input.slice();
    countSort(algo, input, numberOptions);
    timeSort(algo, input, numberOptions);
    expect(input).toEqual(copy);
  });

  it('step stream replays to the exact final array', () => {
    for (const g of GENERATORS) {
      const input = generateInput(g.id, 80, 99);
      const t = traceSort(algo, input, numberOptions);
      const replay = input.slice();
      for (const s of t.steps) applyStep(replay, s);
      expect(replay, g.id).toEqual(t.final);
    }
  });

  it('timeline random access matches sequential replay', () => {
    const input = generateInput('random', 60, 5);
    const t = traceSort(algo, input, numberOptions);
    const tl = Timeline.build(t.initial, new StepTape(traceToTape(algo, input).tape), 500); // tiny budget forces many checkpoints
    const seq = input.slice();
    const states: number[][] = [seq.slice()];
    for (const s of t.steps) { applyStep(seq, s); states.push(seq.slice()); }
    for (const k of [t.steps.length, 0, Math.floor(t.steps.length / 2), 1, t.steps.length - 1]) {
      if (k < 0) continue;
      expect(Array.from(tl.frameAt(k).values), `cursor ${k}`).toEqual(states[k]);
    }
    expect(tl.frameAt(t.steps.length).metrics).toEqual(t.metrics);
  });

  it('packed tape decodes to exactly the object step stream', () => {
    for (const g of ['random', 'negatives', 'few-unique']) {
      const input = generateInput(g, 120, 11);
      const objects = traceSort(algo, input, numberOptions);
      const packed = traceToTape(algo, input);
      const tape = new StepTape(packed.tape);
      expect(tape.length).toBe(objects.steps.length);
      for (let k = 0; k < tape.length; k++) expect(tape.get(k)).toEqual(objects.steps[k]);
      expect(packed.metrics).toEqual(objects.metrics);
      expect(packed.final).toEqual(objects.final);
    }
  });

  it('frees every aux element it allocates', () => {
    const t = traceSort(algo, generateInput('random', 200, 3), numberOptions);
    expect(t.metrics.auxCurrent).toBe(0);
  });

  if (algo.stable) {
    it('is stable', () => {
      type Item = { key: number; id: number };
      const opts: RunOptions<Item> = { cmp: (a, b) => a.key - b.key, key: (x) => x.key };
      fc.assert(fc.property(fc.array(fc.integer({ min: -5, max: 5 }), { maxLength: 150 }), (keys) => {
        const items = keys.map((key, id) => ({ key, id }));
        const out = countSort(algo, items, opts).final;
        for (let i = 1; i < out.length; i++) {
          if (out[i - 1].key === out[i].key) expect(out[i - 1].id).toBeLessThan(out[i].id);
        }
      }), { numRuns: 200 });
    });
  }
});

describe('scale and edge cases', () => {
  it('n log n sorts survive 50k adversarial-ish inputs without stack overflow', () => {
    for (const id of ['merge', 'quick', 'heap', 'shell', 'counting', 'radix']) {
      for (const g of ['sorted', 'reversed', 'all-equal', 'organ-pipe']) {
        const input = generateInput(g, 50_000, 1);
        expect(timeSort(getSort(id), input, numberOptions).final).toEqual(sortedCopy(input));
      }
    }
  });

  it('quick sort stays n log n on every input pattern, including organ pipe', () => {
    const n = 20_000;
    for (const g of GENERATORS) {
      const { metrics } = countSort(getSort('quick'), generateInput(g.id, n, 3), numberOptions);
      expect(metrics.comparisons, g.id).toBeLessThan(3 * n * Math.log2(n));
    }
  });

  it('middle-pivot quick sort is quadratic on organ pipe (a teaching example)', () => {
    const c = (n: number) => countSort(getSort('quick-middle'), generateInput('organ-pipe', n, 0), numberOptions).metrics.comparisons;
    expect(c(4000) / c(2000)).toBeGreaterThan(3.5); // doubling n ~quadruples work
  });

  it('count mode stops runaway runs at the step budget', () => {
    expect(() => countSort(getSort('quick-middle'), generateInput('organ-pipe', 20_000, 0), numberOptions, 1_000_000))
      .toThrow(`stopped after ${(1_000_000).toLocaleString()} steps`); // locale-aware: 1,000,000 or 10,00,000
  });

  it('bubble sort on sorted input does exactly n-1 comparisons and 0 swaps', () => {
    const { metrics } = countSort(getSort('bubble'), generateInput('sorted', 1000, 0), numberOptions);
    expect(metrics.comparisons).toBe(999);
    expect(metrics.swaps).toBe(0);
  });

  it('integer sorts reject non-integer keys with a clear error', () => {
    expect(() => countSort(getSort('counting'), [1.5, 2, 3], numberOptions)).toThrow(/integer/);
    expect(() => countSort(getSort('radix'), [1.5, 2, 3], numberOptions)).toThrow(/integer/);
  });

  it('trace mode enforces the step limit', () => {
    expect(() => traceSort(getSort('bubble'), generateInput('reversed', 500, 0), numberOptions, 1000))
      .toThrow(StepLimitError);
  });

  it('generators are deterministic for a given seed', () => {
    for (const g of GENERATORS) expect(generateInput(g.id, 100, 42)).toEqual(generateInput(g.id, 100, 42));
    expect(generateInput('random', 100, 1)).not.toEqual(generateInput('random', 100, 2));
  });
});

describe('quick sort partitions always make progress', () => {
  it('every partition splits its range into two strictly smaller parts (no range is worked on twice)', async () => {
    const { traceToTape } = await import('../src/core/Runner');
    const { StepTape } = await import('../src/core/StepTape');
    const { getSort } = await import('../src/core/registry');
    const { generateInput, GENERATORS } = await import('../src/core/generators');
    for (const id of ['quick', 'quick-middle']) for (const g of GENERATORS) for (const n of [2, 3, 17, 200]) for (const seed of [1, 2, 3]) {
      const tape = new StepTape(traceToTape(getSort(id), generateInput(g.id, n, seed)).tape);
      const seen = new Set<string>();
      for (let k = 0; k < tape.length; k++) {
        const s = tape.get(k);
        if (s.type !== 'range') continue;
        const key = `${s.lo},${s.hi}`;
        expect(seen.has(key), `${id} ${g.id} n=${n} seed=${seed}: range ${key} partitioned twice`).toBe(false);
        seen.add(key);
      }
    }
  });
});
