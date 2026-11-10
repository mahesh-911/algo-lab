import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { EventTape, initialState } from '../src/core/engine/EventTape';
import { buildEventCheckpoints, EventTimeline } from '../src/core/engine/EventTimeline';
import { forestShape, rankProblem, rootOf } from '../src/core/dsu/inspect';
import { DSU_GENERATORS, generateDSU, parseDSU } from '../src/core/dsu/ops';
import { countDSU, getDSUVariant, listDSUVariants, traceDSU } from '../src/core/dsu/DSURunner';
import { C_HOPS, C_REWRITES, DEV, DSU_COUNTERS, OP_CONNECTED, OP_FIND, OP_UNION, PARENT, type DSUOp } from '../src/core/dsu/types';

type St = Float64Array[];

/** Plain reference: a component label per element, relabelled on every union. */
class RefSets {
  label: number[];
  constructor(n: number) { this.label = Array.from({ length: n }, (_, i) => i); }
  same(a: number, b: number) { return this.label[a] === this.label[b]; }
  union(a: number, b: number) {
    const [from, to] = [this.label[a], this.label[b]];
    if (from === to) return false;
    this.label = this.label.map((l) => (l === from ? to : l));
    return true;
  }
}

/** Same partition: elements share a root exactly when they share a reference label. */
function samePartition(st: St, ref: RefSets): boolean {
  const n = ref.label.length, rootToLabel = new Map<number, number>(), labelToRoot = new Map<number, number>();
  for (let x = 0; x < n; x++) {
    const r = rootOf(st, x), l = ref.label[x];
    if ((rootToLabel.get(r) ?? l) !== l || (labelToRoot.get(l) ?? r) !== r) return false;
    rootToLabel.set(r, l); labelToRoot.set(l, r);
  }
  return true;
}

/**
 * Replays a run and checks, after every operation: same partition as the reference, the right result,
 * the rank invariant (rank variants), compressed paths (compression variants) and the log₂ n height
 * bound (rank variants). At every frame: the parent pointers form a forest (rootOf throws on a cycle).
 */
function checkRun(id: string, n: number, ops: DSUOp[], everyFrame: boolean) {
  const v = getDSUVariant(id);
  const { tape, specs, state } = traceDSU(v, n, ops);
  const T = new EventTape(tape), st = initialState(specs), ref = new RefSets(n);
  let lastRoot = -1, path: number[] = [];
  // A find's compression writes come right after its root event, so check the previous find's path
  // at the next boundary (the next find's root, or the end of the operation).
  let pending: { path: number[]; root: number } | null = null;
  const checkCompressed = () => {
    if (v.compress && pending) for (const x of pending.path) expect(st[PARENT][x], `compressed ${x}`).toBe(pending.root);
    pending = null;
  };
  for (let k = 0; k < T.length; k++) {
    const ev = T.event(k);
    if (ev.kind === DEV.root || ev.kind === DEV.opEnd) checkCompressed();
    T.apply(st, k);
    if (everyFrame) for (let x = 0; x < n; x++) rootOf(st, x);
    if (ev.kind === DEV.opStart) path = [];
    if (ev.kind === DEV.hop) path.push(ev.a);
    if (ev.kind === DEV.root) { lastRoot = ev.a; pending = { path, root: ev.a }; path = []; }
    if (ev.kind !== DEV.opEnd) continue;
    const op = ops[ev.a];
    const expected = op.type === OP_FIND ? 1 : op.type === OP_CONNECTED ? (ref.same(op.a, op.b) ? 1 : 0) : (ref.same(op.a, op.b) ? 0 : 1);
    if (op.type === OP_UNION) ref.union(op.a, op.b);
    expect(ev.b, `op ${ev.a}`).toBe(expected);
    expect(samePartition(st, ref), `partition after op ${ev.a}`).toBe(true);
    if (op.type === OP_FIND) expect(rootOf(st, op.a)).toBe(lastRoot);
    if (v.byRank) {
      expect(rankProblem(st)).toBeNull();
      expect(forestShape(st).height).toBeLessThanOrEqual(Math.floor(Math.log2(n)));
    }
  }
  st.forEach((arr, i) => expect(Array.from(arr)).toEqual(Array.from(state[i])));
  return { T, specs };
}

const workloadArb = fc.integer({ min: 2, max: 16 }).chain((n) => fc.record({
  n: fc.constant(n),
  ops: fc.array(fc.record({ type: fc.constantFrom<0 | 1 | 2>(OP_UNION, OP_UNION, OP_FIND, OP_CONNECTED), a: fc.nat(n - 1), b: fc.nat(n - 1) }), { maxLength: 50 })
    .map((ops) => ops.map((o) => (o.type === OP_FIND ? { ...o, b: -1 } : o))),
}));

describe.each(listDSUVariants().map((v) => [v.name, v.id] as const))('%s', (_name, id) => {
  it('random workloads: same partition as a reference after every op, valid forest at every frame', () => {
    fc.assert(fc.property(workloadArb, ({ n, ops }) => { checkRun(id, n, ops as DSUOp[], true); }), { numRuns: 300 });
  });

  it('every built-in workload, small and large', () => {
    for (const g of DSU_GENERATORS) for (const n of [2, 3, 17, 300]) {
      const w = generateDSU(g.id, n, 5);
      checkRun(id, w.n, w.ops, n <= 17);
    }
  });
});

describe('what the variants teach', () => {
  const chain = generateDSU('chain', 400, 1);
  const hops = (id: string) => countDSU(getDSUVariant(id), chain.n, chain.ops).counters[C_HOPS];
  const height = (id: string, w = chain) => forestShape(traceDSU(getDSUVariant(id), w.n, w.ops).state).height;

  it('the chain workload makes naive trees n−1 tall; union by rank keeps them flat', () => {
    expect(height('dsu-naive')).toBe(399);
    expect(height('dsu-rank')).toBeLessThanOrEqual(1);
  });

  it('naive pays ~n hops per repeated find; compression pays once, then almost nothing', () => {
    expect(hops('dsu-naive')).toBeGreaterThan(133 * 399 * 0.99);
    expect(hops('dsu-compress')).toBeLessThan(399 * 3);
    expect(countDSU(getDSUVariant('dsu-compress'), chain.n, chain.ops).counters[C_REWRITES]).toBeGreaterThan(300);
  });

  it('balanced merging drives union by rank to exactly log₂ n height', () => {
    const w = generateDSU('balanced', 256, 0);
    expect(height('dsu-rank', w)).toBe(8);
    expect(height('dsu-both', w)).toBeLessThanOrEqual(8);
  });

  it('timeline random access matches sequential replay', () => {
    const w = generateDSU('random', 200, 3);
    for (const v of listDSUVariants()) {
      const { T, specs } = checkRun(v.id, w.n, w.ops, false);
      expect(T.length).toBeGreaterThan(256);
      const tl = new EventTimeline(T, buildEventCheckpoints(initialState(specs), T, DSU_COUNTERS, 4000), DSU_COUNTERS);
      const seq = initialState(specs), want = new Set([0, 1, 300, Math.floor(T.length / 2), T.length]);
      for (let k = 0; k <= T.length; k++) {
        if (want.has(k)) expect(Array.from(tl.frameAt(k).state[PARENT]), `${v.id} @${k}`).toEqual(Array.from(seq[PARENT]));
        if (k < T.length) T.apply(seq, k);
      }
    }
  });
});

describe('parseDSU', () => {
  it('reads operations and infers the element count', () => {
    expect(parseDSU('union 1 2, u 3 4\nfind 2; f 4\nconnected 1 4, c 0 2')).toEqual({
      ok: true,
      workload: { n: 5, ops: [
        { type: 0, a: 1, b: 2 }, { type: 0, a: 3, b: 4 }, { type: 1, a: 2, b: -1 }, { type: 1, a: 4, b: -1 },
        { type: 2, a: 1, b: 4 }, { type: 2, a: 0, b: 2 },
      ] },
    });
    expect(parseDSU('elements 10\nunion 0 1')).toMatchObject({ ok: true, workload: { n: 10 } });
  });

  it('explains mistakes', () => {
    expect(parseDSU('union 1')).toMatchObject({ ok: false, error: expect.stringMatching(/takes 2/) });
    expect(parseDSU('merge 1 x')).toMatchObject({ ok: false });
    expect(parseDSU('jump 1 2')).toMatchObject({ ok: false, error: expect.stringMatching(/jump 1 2/) });
    expect(parseDSU('elements 3\nunion 1 5')).toMatchObject({ ok: false, error: expect.stringMatching(/out of range/) });
  });
});
