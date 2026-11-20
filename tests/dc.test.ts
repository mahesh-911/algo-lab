import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { EventTape, initialState } from '../src/core/engine/EventTape';
import { buildEventCheckpoints, EventTimeline } from '../src/core/engine/EventTimeline';
import { closestBrute, closestDC, fromDigits, karatsubaDigits, matBlocked, matNaive, matStrassen, schoolbook, strassenMuls, toDigits } from '../src/core/dc/bench';
import { countDC, getDCAlgorithm, traceDC, totals } from '../src/core/dc/DCRunner';
import { generateMatrices, generateNumbers, generatePoints, MATRIX_GENERATORS, NUMBER_GENERATORS, parseNumberPair, parsePoints, POINT_GENERATORS } from '../src/core/dc/inputs';
import { C_ACTIVE, C_DONE, C_UNSEEN, CSTATE, DC_COUNTERS, DEV, type CallInfo, type DCInput } from '../src/core/dc/types';
import { bruteForceClosest } from '../src/algorithms/dc/closestPair';

/** Replays a traced run and checks the recursion at every frame: the active calls always form one root-to-leaf chain. */
function checkRecursion(input: DCInput, id: string, fanout: number) {
  const r = traceDC(getDCAlgorithm(id), input);
  const T = new EventTape(r.tape), st = initialState(r.specs), calls: CallInfo[] = r.calls;
  const stack: number[] = [];
  for (let k = 0; k < T.length; k++) {
    const ev = T.event(k);
    T.apply(st, k);
    if (ev.kind === DEV.enter) { expect(ev.b).toBe(stack.length ? stack[stack.length - 1] : -1); stack.push(ev.a); }
    if (ev.kind === DEV.leave) expect(stack.pop()).toBe(ev.a);
    // state agrees with the stack: exactly the stacked calls are active (checked in full on small runs)
    if (calls.length > 300 && k % 97 !== 0) continue;
    const active = [...st[CSTATE].keys()].filter((c) => st[CSTATE][c] === C_ACTIVE);
    expect(active).toEqual([...stack].sort((a, b) => a - b));
  }
  expect(stack).toEqual([]);
  expect(Array.from(st[CSTATE]).every((s) => s === C_DONE)).toBe(true);
  // tree shape: parents start before children; every internal call has exactly `fanout` children
  const kids = calls.map(() => 0);
  calls.forEach((c, i) => { if (c.parent >= 0) { expect(c.parent).toBeLessThan(i); expect(c.depth).toBe(calls[c.parent].depth + 1); kids[c.parent]++; } });
  for (const k of kids) expect([0, fanout]).toContain(k);
  r.state.forEach((arr, i) => expect(Array.from(arr)).toEqual(Array.from(st[i]))); // replay == run
  void C_UNSEEN;
  return r;
}

describe('Karatsuba', () => {
  const numArb = fc.tuple(fc.bigInt({ min: 0n, max: 10n ** 24n }), fc.bigInt({ min: 0n, max: 10n ** 24n }));
  it('multiplies correctly, three subproblems per call, consistent recursion at every frame', () => {
    fc.assert(fc.property(numArb, ([a, b]) => {
      const r = checkRecursion({ kind: 'numbers', x: a.toString(), y: b.toString() }, 'karatsuba', 3);
      expect(r.result).toBe((a * b).toString());
      // one digit product per leaf
      expect(totals(r.state).muls).toBe(r.calls.filter((c) => c.size === 1).length);
    }), { numRuns: 150 });
  });

  it('needs far fewer digit products than long multiplication as numbers grow', () => {
    const muls = (n: number) => countDC(getDCAlgorithm('karatsuba'), generateNumbers('random', n, 3)).muls;
    expect(muls(64)).toBeLessThan(64 * 64 / 2);
    expect(muls(64) / muls(32)).toBeLessThan(3.6); // ≈ 3 per doubling, vs 4 for n²
  });

  it('the fast digit-array versions agree with BigInt at every cutoff', () => {
    fc.assert(fc.property(fc.bigInt({ min: 0n, max: 10n ** 80n }), fc.bigInt({ min: 0n, max: 10n ** 80n }), fc.integer({ min: 1, max: 40 }), (a, b, cutoff) => {
      const want = (a * b).toString();
      expect(fromDigits(schoolbook(toDigits(a.toString()), toDigits(b.toString())))).toBe(want);
      expect(fromDigits(karatsubaDigits(toDigits(a.toString()), toDigits(b.toString()), cutoff))).toBe(want);
    }), { numRuns: 200 });
  });
});

describe('Strassen', () => {
  it('equals the naive product, seven subproblems per call, and counts multiplications exactly', () => {
    for (const g of MATRIX_GENERATORS) for (const n of [2, 4, 8, 16]) for (const leaf of [1, 2, 4]) {
      const input = generateMatrices(g.id, n, leaf, n + leaf);
      const r = checkRecursion(input, 'strassen', 7);
      const want = Array.from(matNaive(Float64Array.from(input.a), Float64Array.from(input.b), n));
      expect(r.result.split(',').map(Number)).toEqual(want);
      expect(totals(r.state).muls).toBe(strassenMuls(n, leaf));
    }
  });

  it('identity: the answer is A itself', () => {
    const input = generateMatrices('identity', 8, 1, 2);
    expect(traceDC(getDCAlgorithm('strassen'), input).result.split(',').map(Number)).toEqual(input.a);
  });

  it('the fast versions agree: naive, blocked (any tile) and Strassen (any cutoff)', () => {
    for (const n of [1, 2, 8, 32, 64]) {
      const a = Float64Array.from({ length: n * n }, (_, i) => ((i * 7919) % 13) - 6), b = Float64Array.from({ length: n * n }, (_, i) => ((i * 104729) % 11) - 5);
      const want = Array.from(matNaive(a, b, n));
      for (const tile of [1, 3, 32]) expect(Array.from(matBlocked(a, b, n, tile))).toEqual(want);
      for (const cutoff of [1, 2, 16]) expect(Array.from(matStrassen(a, b, n, cutoff))).toEqual(want);
    }
    expect(strassenMuls(512, 64)).toBe(7 ** 3 * 64 ** 3);
  });
});

describe('closest pair', () => {
  const pointsArb = fc.array(fc.tuple(fc.integer({ min: 0, max: 40 }), fc.integer({ min: 0, max: 40 })), { minLength: 2, maxLength: 60 })
    .map((ps) => ({ kind: 'points' as const, xs: ps.map((p) => p[0]), ys: ps.map((p) => p[1]) }));
  it('finds the same distance as brute force (duplicates and ties included), two halves per call', () => {
    fc.assert(fc.property(pointsArb, (input) => {
      const r = checkRecursion(input, 'closest-pair', 2);
      const [i, j, d] = r.result.split(',').map(Number);
      const want = bruteForceClosest(input.xs, input.ys).d;
      expect(d).toBeCloseTo(want, 9);
      expect(Math.hypot(input.xs[i] - input.xs[j], input.ys[i] - input.ys[j])).toBeCloseTo(want, 9);
      expect(closestDC(input.xs, input.ys)).toBeCloseTo(want, 9);
      expect(closestBrute(input.xs, input.ys)).toBeCloseTo(want, 9);
    }), { numRuns: 300 });
  });

  it('computes O(n log n) distances: the strip never checks more than 7 neighbours per point', () => {
    for (const g of POINT_GENERATORS) {
      const input = generatePoints(g.id, 400, 5);
      const { dists } = countDC(getDCAlgorithm('closest-pair'), input);
      expect(dists, g.id).toBeLessThan(7 * 400 * Math.log2(400));
      expect(dists, g.id).toBeLessThan((400 * 399) / 2 / 5);
    }
  });
});

describe('inputs, timeline and parsing', () => {
  it('every generator works at small and large sizes', () => {
    for (const g of NUMBER_GENERATORS) for (const n of [1, 2, 7, 64]) {
      const input = generateNumbers(g.id, n, 1);
      expect(traceDC(getDCAlgorithm('karatsuba'), input).result).toBe((BigInt(input.x) * BigInt(input.y)).toString());
    }
    for (const g of POINT_GENERATORS) for (const n of [2, 3, 4, 50]) expect(generatePoints(g.id, n, 1).xs).toHaveLength(n);
  });

  it('timeline random access matches sequential replay', () => {
    const r = traceDC(getDCAlgorithm('closest-pair'), generatePoints('clusters', 120, 2));
    const T = new EventTape(r.tape);
    const tl = new EventTimeline(T, buildEventCheckpoints(initialState(r.specs), T, DC_COUNTERS, 2000), DC_COUNTERS);
    const seq = initialState(r.specs), want = new Set([0, 1, 77, Math.floor(T.length / 2), T.length]);
    for (let k = 0; k <= T.length; k++) {
      if (want.has(k)) tl.frameAt(k).state.forEach((arr, i) => expect(Array.from(arr), `@${k}`).toEqual(Array.from(seq[i])));
      if (k < T.length) T.apply(seq, k);
    }
  });

  it('parses numbers and points, and explains mistakes', () => {
    expect(parseNumberPair('0012 × 34')).toEqual({ ok: true, input: { kind: 'numbers', x: '12', y: '34' } });
    expect(parseNumberPair('12, 34')).toMatchObject({ ok: true });
    expect(parseNumberPair('12')).toMatchObject({ ok: false });
    expect(parseNumberPair('-3 4')).toMatchObject({ ok: false });
    expect(parseNumberPair(`${'9'.repeat(65)} 1`)).toMatchObject({ ok: false, error: expect.stringMatching(/65 digits/) });
    expect(parsePoints('1, 2\n(3 4)\n[5,6]')).toEqual({ ok: true, input: { kind: 'points', xs: [1, 3, 5], ys: [2, 4, 6] } });
    expect(parsePoints('1 2')).toMatchObject({ ok: false });
    expect(parsePoints('1 2\nx y')).toMatchObject({ ok: false, error: expect.stringMatching(/x y/) });
  });
});

describe('recursion tree for merge and quick sort', async () => {
  const { traceToTape } = await import('../src/core/Runner');
  const { StepTape } = await import('../src/core/StepTape');
  const { getSort } = await import('../src/core/registry');
  const { generateInput } = await import('../src/core/generators');
  const { sortRecursion, sortCallStatus, sortCurrentCall } = await import('../src/viz/sortRecursion');
  it.each(['merge', 'quick', 'quick-middle'])('%s: ranges nest into one tree; statuses move forward', (id) => {
    for (const gen of ['random', 'sorted', 'reversed', 'few-unique']) for (const n of [2, 9, 100]) {
      const tape = new StepTape(traceToTape(getSort(id), generateInput(gen, n, 3)).tape);
      const t = sortRecursion(tape);
      expect(t.nodes.filter((x) => x.parent < 0)).toHaveLength(1);
      // children lie inside their parent and don't overlap each other
      const span = (lab: string) => lab.match(/\d+/g)!.map(Number);
      t.nodes.forEach((x, i) => {
        if (x.parent < 0) return;
        const [plo, phi = plo] = span(t.nodes[x.parent].label), [lo, hi = lo] = span(x.label);
        expect(lo >= plo && hi <= phi && (hi - lo) < (phi - plo), `${id} ${gen} ${n} node ${i}`).toBe(true);
      });
      if (id === 'merge') expect(t.nodes).toHaveLength(n - 1); // one merge per internal node of a binary split
      let prev = t.nodes.map(() => 0);
      for (const cursor of [0, 1, Math.floor(tape.length / 3), tape.length]) {
        const now = t.nodes.map((_, i) => sortCallStatus(t, i, cursor));
        now.forEach((v, i) => expect(v).toBeGreaterThanOrEqual(prev[i]));
        prev = now;
      }
      expect(prev.every((v) => v === 2)).toBe(true);
      expect(sortCurrentCall(t, 0)).toBe(-1);
    }
  });
});
