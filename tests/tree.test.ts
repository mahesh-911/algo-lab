import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { EventTape, initialState } from '../src/core/engine/EventTape';
import { buildEventCheckpoints, EventTimeline } from '../src/core/engine/EventTimeline';
import { avlProblem, binaryHeight, binaryInOrder, btreeWalk } from '../src/core/tree/inspect';
import { generateOps, OPS_GENERATORS, parseOps } from '../src/core/tree/ops';
import { countTree, getTreeStructure, traceTree } from '../src/core/tree/TreeRunner';
import { C_ROTATIONS, C_SPLITS, C_VISITS, OP_DELETE, OP_INSERT, OP_SEARCH, TEV, TREE_COUNTERS, type Op } from '../src/core/tree/types';

type St = readonly Float64Array[];
const CONFIGS = [
  { id: 'bst', t: 2 }, { id: 'avl', t: 2 }, { id: 'btree', t: 2 }, { id: 'btree', t: 3 }, { id: 'btree', t: 5 },
] as const;

/** Sorted keys of the tree, checking structure (strict = full invariants, for op boundaries). */
function keysOf(id: string, st: St, strict: boolean): number[] {
  if (id === 'btree') return btreeWalk(st, strict).keys;
  const keys = binaryInOrder(st);
  // mid-operation, a key copied from its successor briefly appears twice; at op boundaries keys must be strictly increasing
  for (let i = 1; i < keys.length; i++) if (strict ? !(keys[i - 1] < keys[i]) : !(keys[i - 1] <= keys[i])) throw new Error('in-order keys not increasing');
  if (strict && id === 'avl') { const p = avlProblem(st); if (p) throw new Error(p); }
  return keys;
}

/**
 * Replays a run and checks: the tree is well-formed at EVERY frame (what you see while stepping),
 * and at the end of every operation it holds exactly the reference set's keys with all invariants,
 * and the operation's reported result is right.
 */
function checkRun(id: string, t: number, ops: Op[], everyFrame: boolean) {
  const algo = getTreeStructure(id);
  const { tape, specs, state } = traceTree(algo, ops, { t });
  const T = new EventTape(tape);
  const st = initialState(specs);
  const ref = new Set<number>();
  for (let k = 0; k < T.length; k++) {
    T.apply(st, k);
    if (everyFrame) keysOf(id, st, false);
    const ev = T.event(k);
    if (ev.kind !== TEV.opEnd) continue;
    const op = ops[ev.a];
    const expected = op.type === OP_INSERT ? !ref.has(op.key) : ref.has(op.key);
    expect(ev.b, `op ${ev.a}: ${op.type} ${op.key}`).toBe(expected ? 1 : 0);
    if (op.type === OP_INSERT) ref.add(op.key);
    if (op.type === OP_DELETE) ref.delete(op.key);
    expect(keysOf(id, st, true), `after op ${ev.a}`).toEqual([...ref].sort((a, b) => a - b));
  }
  st.forEach((arr, i) => expect(Array.from(arr)).toEqual(Array.from(state[i]))); // replay == real run
  return { tape: T, specs, state };
}

const opsArb = (maxKey: number, maxLen: number) => fc.array(
  fc.record({ type: fc.constantFrom<0 | 1 | 2>(OP_INSERT, OP_INSERT, OP_DELETE, OP_SEARCH), key: fc.integer({ min: 0, max: maxKey }) }),
  { maxLength: maxLen },
) as fc.Arbitrary<Op[]>;

describe.each(CONFIGS.map((c) => [`${c.id}${c.id === 'btree' ? ` t=${c.t}` : ''}`, c] as const))('%s', (_name, { id, t }) => {
  it('random insert/delete/search sequences: correct results and invariants after every op, valid tree at every frame', () => {
    fc.assert(fc.property(opsArb(30, 60), (ops) => { checkRun(id, t, ops, true); }), { numRuns: 300 });
  });

  it('larger sequences with heavy deletion keep every invariant', () => {
    for (let seed = 1; seed <= 6; seed++) {
      checkRun(id, t, generateOps('delete-all', 300, seed), false);
      checkRun(id, t, generateOps('mixed', 400, seed), false);
    }
  });

  it('every built-in workload runs cleanly', () => {
    for (const g of OPS_GENERATORS) checkRun(id, t, generateOps(g.id, 60, 9), true);
  });
});

describe('structure behaviour', () => {
  const sorted = generateOps('sorted', 200, 0);
  const height = (id: string, ops: Op[], t = 2) => {
    const { state } = traceTree(getTreeStructure(id), ops, { t });
    return id === 'btree' ? btreeWalk(state, true).height : binaryHeight(state);
  };

  it('sorted inserts turn a BST into a 200-deep list; AVL stays within 1.44·log2(n)', () => {
    expect(height('bst', sorted)).toBe(200);
    expect(height('avl', sorted)).toBeLessThanOrEqual(Math.ceil(1.44 * Math.log2(202)));
  });

  it('bigger B-tree nodes mean fewer levels and fewer node visits', () => {
    const ops = generateOps('random', 500, 4);
    const h2 = height('btree', ops, 2), h5 = height('btree', ops, 5);
    expect(h5).toBeLessThan(h2);
    const v = (t: number) => countTree(getTreeStructure('btree'), ops, { t }).counters[C_VISITS];
    expect(v(5)).toBeLessThan(v(2));
  });

  it('counters: AVL rotates on sorted input, BST never does; B-tree splits', () => {
    expect(countTree(getTreeStructure('avl'), sorted, { t: 2 }).counters[C_ROTATIONS]).toBeGreaterThan(150);
    expect(countTree(getTreeStructure('bst'), sorted, { t: 2 }).counters[C_ROTATIONS]).toBe(0);
    expect(countTree(getTreeStructure('btree'), sorted, { t: 2 }).counters[C_SPLITS]).toBeGreaterThan(50);
  });

  it('timeline random access matches sequential replay (past buffer growth)', () => {
    for (const { id, t } of CONFIGS) {
      const ops = generateOps('mixed', 150, 2);
      const { tape, specs } = checkRun(id, t, ops, false);
      expect(tape.length).toBeGreaterThan(256);
      const tl = new EventTimeline(tape, buildEventCheckpoints(initialState(specs), tape, TREE_COUNTERS, 3000), TREE_COUNTERS);
      const seq = initialState(specs);
      const targets = new Set([0, 1, 97, Math.floor(tape.length / 2), tape.length - 1, tape.length]);
      for (let k = 0; k <= tape.length; k++) {
        if (targets.has(k)) [...targets].length && tl.frameAt(k).state.forEach((arr, i) => expect(Array.from(arr), `${id} step ${k}`).toEqual(Array.from(seq[i])));
        if (k < tape.length) tape.apply(seq, k);
      }
      // jumping backwards works too
      expect(Array.from(tl.frameAt(5).state[0])).toEqual(Array.from(new EventTimeline(tape, buildEventCheckpoints(initialState(specs), tape, TREE_COUNTERS), TREE_COUNTERS).frameAt(5).state[0]));
    }
  });
});

describe('parseOps', () => {
  it('accepts words, symbols, bare numbers and ranges', () => {
    expect(parseOps('insert 5, i 3; +7\n9\ndelete 5, d 2, -3\nsearch 7, ?1, find 9\ninsert 10..12\nadd 20..18')).toEqual({
      ok: true,
      ops: [
        { type: 0, key: 5 }, { type: 0, key: 3 }, { type: 0, key: 7 }, { type: 0, key: 9 },
        { type: 1, key: 5 }, { type: 1, key: 2 }, { type: 1, key: 3 },
        { type: 2, key: 7 }, { type: 2, key: 1 }, { type: 2, key: 9 },
        { type: 0, key: 10 }, { type: 0, key: 11 }, { type: 0, key: 12 },
        { type: 0, key: 20 }, { type: 0, key: 19 }, { type: 0, key: 18 },
      ],
    });
  });

  it('explains what it could not read', () => {
    expect(parseOps('insert 5, jump 3')).toMatchObject({ ok: false, error: expect.stringMatching(/jump/) });
    expect(parseOps('insert five')).toMatchObject({ ok: false, error: expect.stringMatching(/insert five/) });
    expect(parseOps('   ').ok).toBe(false);
    expect(parseOps('insert 1..5000').ok).toBe(false);
  });
});
