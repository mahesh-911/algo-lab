import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { greedyCoins } from '../src/algorithms/dp/coinChange';
import { decodeOp, OP_DEL, OP_INS, OP_MATCH, OP_SUB } from '../src/algorithms/dp/editDistance';
import { answerItems } from '../src/algorithms/dp/util';
import { EventTape, initialState } from '../src/core/engine/EventTape';
import { buildEventCheckpoints, EventTimeline } from '../src/core/engine/EventTimeline';
import { DP_GENERATORS, generateDPInput } from '../src/core/dp/generators';
import { countDP, getDPAlgorithm, listDPAlgorithms, traceDP } from '../src/core/dp/DPRunner';
import { DP_EXAMPLES, parseDP } from '../src/core/dp/parseDP';
import { C_CALLS, C_FILLS, C_HITS, DP_COUNTERS, VALUE, type DPInput } from '../src/core/dp/types';
import { runDPTraceJob } from '../src/viz/dp/dpTraceJob';

const run = (id: string, input: DPInput) => traceDP(getDPAlgorithm(id), input).state;
const last = (st: Float64Array[]) => st[VALUE][st[VALUE].length - 1];
const RUNS = { numRuns: 300 };

// ---------- independent references ----------

const fibRef = (n: number) => { let a = 0, b = 1; for (let i = 0; i < n; i++) [a, b] = [b, a + b]; return a; };

/** Top-down memoized LCS on suffixes: a different formulation from the bottom-up prefix table. */
function lcsRef(a: string, b: string): number {
  const memo = new Map<string, number>();
  const f = (i: number, j: number): number => {
    if (i === a.length || j === b.length) return 0;
    const k = `${i},${j}`;
    if (!memo.has(k)) memo.set(k, a[i] === b[j] ? 1 + f(i + 1, j + 1) : Math.max(f(i + 1, j), f(i, j + 1)));
    return memo.get(k)!;
  };
  return f(0, 0);
}
const isSubsequence = (s: string, t: string) => { let i = 0; for (const ch of t) if (ch === s[i]) i++; return i === s.length; };

function editRef(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

function knapsackBrute(items: { w: number; v: number }[], cap: number): number {
  let best = 0;
  for (let mask = 0; mask < 1 << items.length; mask++) {
    let w = 0, v = 0;
    items.forEach((it, k) => { if (mask & (1 << k)) { w += it.w; v += it.v; } });
    if (w <= cap && v > best) best = v;
  }
  return best;
}

/** BFS over amounts: fewest coins, Infinity if unreachable. */
function coinsRef(coins: number[], amount: number): number {
  const d = new Array<number>(amount + 1).fill(Infinity);
  d[0] = 0;
  const q = [0];
  for (let h = 0; h < q.length; h++) for (const c of coins) {
    const x = q[h] + c;
    if (x <= amount && d[x] === Infinity) { d[x] = d[q[h]] + 1; q.push(x); }
  }
  return d[amount];
}

// ---------- algorithms ----------

describe('DP algorithms vs references', () => {
  it('Fibonacci: both versions compute fib(n); plain recursion makes 2·fib(n+1) − 1 calls, memoized makes n + 1', () => {
    for (let n = 0; n <= 20; n++) {
      const naive = countDP(getDPAlgorithm('fib-naive'), { kind: 'fib', n });
      const memo = countDP(getDPAlgorithm('fib-memo'), { kind: 'fib', n });
      expect(naive.state[VALUE][n]).toBe(fibRef(n));
      expect(memo.state[VALUE][n]).toBe(fibRef(n));
      expect(naive.counters[C_CALLS]).toBe(2 * fibRef(n + 1) - 1);
      const distinct = n === 1 ? 1 : n + 1; // fib(1) is a base case and never asks for fib(0)
      expect(memo.counters[C_CALLS]).toBe(distinct);
      expect(memo.counters[C_FILLS]).toBe(distinct);
      expect(memo.counters[C_HITS]).toBe(Math.max(0, n - 2)); // 2n−1 requests − (n+1) real calls
    }
    expect(run('fib-memo', { kind: 'fib', n: 78 })[VALUE][78]).toBe(8944394323791464);
  });

  const strings = fc.tuple(fc.stringOf(fc.constantFrom('a', 'b', 'c'), { maxLength: 14 }), fc.stringOf(fc.constantFrom('a', 'b', 'c'), { maxLength: 14 }));

  it('LCS: length matches a top-down reference; the reconstructed string is a common subsequence of that length', () => {
    fc.assert(fc.property(strings, ([a, b]) => {
      const st = run('lcs', { kind: 'strings', a, b });
      const L = lcsRef(a, b);
      expect(last(st)).toBe(L);
      const s = answerItems(st).reverse().map((i) => a[i]).join('');
      expect(s).toHaveLength(L);
      expect(isSubsequence(s, a) && isSubsequence(s, b)).toBe(true);
    }), RUNS);
  });

  it('Edit distance: matches a two-row reference; replaying the edits turns a into b', () => {
    fc.assert(fc.property(strings, ([a, b]) => {
      const st = run('edit', { kind: 'strings', a, b });
      const d = editRef(a, b);
      expect(last(st)).toBe(d);
      const ops = answerItems(st).reverse().map(decodeOp);
      expect(ops.filter((o) => o.op !== OP_MATCH)).toHaveLength(d);
      // apply the alignment left to right
      let out = '';
      for (const { op, i, j } of ops) {
        if (op === OP_MATCH) { expect(a[i]).toBe(b[j]); out += a[i]; }
        else if (op === OP_SUB || op === OP_INS) out += b[j];
        else expect(op).toBe(OP_DEL);
      }
      expect(out).toBe(b);
    }), RUNS);
  });

  it('0/1 knapsack: optimal value equals brute force; chosen items fit and add up to it', () => {
    const items = fc.array(fc.record({ w: fc.integer({ min: 1, max: 10 }), v: fc.integer({ min: 0, max: 20 }) }), { maxLength: 10 });
    fc.assert(fc.property(items, fc.integer({ min: 0, max: 30 }), (its, cap) => {
      const st = run('knapsack', { kind: 'knapsack', items: its, capacity: cap });
      const best = knapsackBrute(its, cap);
      expect(last(st)).toBe(best);
      const chosen = answerItems(st);
      expect(new Set(chosen).size).toBe(chosen.length);
      expect(chosen.reduce((s, k) => s + its[k].w, 0)).toBeLessThanOrEqual(cap);
      expect(chosen.reduce((s, k) => s + its[k].v, 0)).toBe(best);
    }), RUNS);
  });

  it('Coin change: fewest coins equals BFS reference; the coins used add up to the amount', () => {
    const coins = fc.uniqueArray(fc.integer({ min: 1, max: 12 }), { minLength: 1, maxLength: 4 }).map((c) => c.sort((x, y) => x - y));
    fc.assert(fc.property(coins, fc.integer({ min: 0, max: 60 }), (cs, amount) => {
      const st = run('coins', { kind: 'coins', coins: cs, amount });
      const best = coinsRef(cs, amount);
      expect(st[VALUE][amount]).toBe(best);
      const used = answerItems(st);
      if (best === Infinity) expect(used).toHaveLength(0);
      else { expect(used).toHaveLength(best); expect(used.reduce((s, c) => s + c, 0)).toBe(amount); }
    }), RUNS);
  });

  it('coin change summary explains when greedy loses', () => {
    const input: DPInput = { kind: 'coins', coins: [1, 3, 4], amount: 6 };
    expect(greedyCoins(input)).toEqual([4, 1, 1]);
    const r = runDPTraceJob({ id: 1, algorithmId: 'coins', source: { kind: 'custom', input, version: 1 } });
    expect(r.ok && r.summary.join(' ')).toMatch(/Fewest coins for 6: 2 \(3 \+ 3\).*Greedy would use 3/);
  });
});

describe('DP engine', () => {
  const big: Record<string, DPInput> = {
    'fib-naive': { kind: 'fib', n: 18 },
    'fib-memo': { kind: 'fib', n: 78 },
    lcs: generateDPInput('dna', 120, 3),
    edit: generateDPInput('mutated', 120, 3),
    knapsack: generateDPInput('items', 40, 3),
    coins: generateDPInput('coins-tricky', 1500, 3),
  };

  it.each(Object.keys(big))('%s: replay (random access) matches the real final state and counters at large sizes', (id) => {
    const algo = getDPAlgorithm(id);
    const { tape, state, specs } = traceDP(algo, big[id]);
    expect(tape.length).toBeGreaterThan(256); // past the recorder's first buffer growth
    const t = new EventTape(tape);
    const tl = new EventTimeline(t, buildEventCheckpoints(initialState(specs), t, DP_COUNTERS, 2000), DP_COUNTERS);
    tl.frameAt(tl.length).state.forEach((arr, i) => expect(Array.from(arr), `array ${i}`).toEqual(Array.from(state[i])));
    expect(Array.from(tl.frameAt(tl.length).counters)).toEqual(Array.from(countDP(algo, big[id]).counters));
    const seq = initialState(specs);
    const snaps = [seq.map((a) => a.slice())];
    for (let k = 0; k < t.length; k++) { t.apply(seq, k); if (k % 97 === 0 || k === t.length - 1) snaps[k + 1] = seq.map((a) => a.slice()); }
    for (const k of [1, 98, Math.floor(t.length / 97) * 97 + 1, t.length]) {
      if (snaps[k]) tl.frameAt(k).state.forEach((arr, i) => expect(Array.from(arr), `step ${k}`).toEqual(Array.from(snaps[k][i])));
    }
  });

  it('every algorithm handles the smallest inputs', () => {
    expect(last(run('lcs', { kind: 'strings', a: '', b: 'abc' }))).toBe(0);
    expect(last(run('edit', { kind: 'strings', a: '', b: 'abc' }))).toBe(3);
    expect(last(run('knapsack', { kind: 'knapsack', items: [], capacity: 5 }))).toBe(0);
    expect(run('coins', { kind: 'coins', coins: [2], amount: 0 })[VALUE][0]).toBe(0);
    expect(run('fib-naive', { kind: 'fib', n: 0 })[VALUE][0]).toBe(0);
  });

  it('rejects tables that are too big, and inputs of the wrong kind, with clear errors', () => {
    const tooBig = runDPTraceJob({ id: 1, algorithmId: 'knapsack', source: { kind: 'custom', version: 1, input: { kind: 'knapsack', items: [{ w: 1, v: 1 }], capacity: 1_000_000 } } });
    expect(tooBig.ok).toBe(false);
    if (!tooBig.ok) expect(tooBig.error).toMatch(/cells; the limit is/);
    expect(() => traceDP(getDPAlgorithm('lcs'), { kind: 'fib', n: 3 })).toThrow(/needs strings input/);
  });

  it('every generator produces input its algorithms accept', () => {
    for (const g of DP_GENERATORS) for (const algo of listDPAlgorithms().filter((a) => a.kind === g.kind)) {
      const input = generateDPInput(g.id, Math.min(10, algo.maxSize), 1);
      expect(() => traceDP(algo, input), `${g.id} → ${algo.id}`).not.toThrow();
      expect(generateDPInput(g.id, 10, 5)).toEqual(generateDPInput(g.id, 10, 5));
    }
  });
});

describe('parseDP', () => {
  it('accepts the built-in examples', () => {
    for (const kind of ['fib', 'strings', 'knapsack', 'coins'] as const) expect(parseDP(kind, DP_EXAMPLES[kind], 1000).ok, kind).toBe(true);
    expect(parseDP('coins', 'coins: 25, 10, 5, 1, 5\namount: 63', 1000)).toEqual({ ok: true, input: { kind: 'coins', coins: [1, 5, 10, 25], amount: 63 } });
    expect(parseDP('strings', 'hello world\nyellow  bird\n', 100)).toEqual({ ok: true, input: { kind: 'strings', a: 'hello world', b: 'yellow  bird' } });
  });

  it('explains what is wrong', () => {
    expect(parseDP('fib', '30', 25)).toMatchObject({ ok: false, error: expect.stringMatching(/at most 25/) });
    expect(parseDP('knapsack', '10\n5 x', 50)).toMatchObject({ ok: false, error: expect.stringMatching(/Line 2/) });
    expect(parseDP('coins', '0 5\n10', 50)).toMatchObject({ ok: false, error: expect.stringMatching(/positive/) });
    expect(parseDP('strings', 'only one line', 50).ok).toBe(false);
  });
});
