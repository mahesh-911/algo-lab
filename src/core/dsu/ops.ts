import { mulberry32, type Rng } from '../generators';
import { DSU_OP_NAMES, MAX_DSU_ELEMENTS, MAX_DSU_OPS, OP_CONNECTED, OP_FIND, OP_UNION, type DSUOp } from './types';

export interface DSUWorkload { n: number; ops: DSUOp[] }
export interface DSUGenerator { id: string; name: string; generate(n: number, rng: Rng): DSUWorkload }

const randInt = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
const U = (a: number, b: number): DSUOp => ({ type: OP_UNION, a, b });
const F = (a: number): DSUOp => ({ type: OP_FIND, a, b: -1 });
const C = (a: number, b: number): DSUOp => ({ type: OP_CONNECTED, a, b });

export const DSU_GENERATORS: DSUGenerator[] = [
  {
    id: 'random', name: 'Random unions, finds and queries', generate: (n, rng) => {
      const ops: DSUOp[] = [];
      for (let i = 0; i < n; i++) {
        const r = rng();
        const a = randInt(rng, 0, n - 1), b = randInt(rng, 0, n - 1);
        ops.push(r < 0.6 ? U(a, b) : r < 0.8 ? F(a) : C(a, b));
      }
      return { n, ops };
    },
  },
  {
    id: 'chain', name: 'Chain, then repeated finds (worst for naive)', generate: (n) => {
      const ops: DSUOp[] = [];
      for (let i = 0; i + 1 < n; i++) ops.push(U(i, i + 1));
      for (let k = 0; k < Math.max(1, Math.floor(n / 3)); k++) ops.push(F(0));
      return { n, ops };
    },
  },
  {
    id: 'balanced', name: 'Pairs, then pairs of pairs (log n height)', generate: (n) => {
      const ops: DSUOp[] = [];
      for (let step = 1; step < n; step *= 2) for (let i = 0; i + step < n; i += 2 * step) ops.push(U(i, i + step));
      ops.push(F(n - 1));
      return { n, ops };
    },
  },
  {
    id: 'components', name: 'Graph edges, then connectivity queries', generate: (n, rng) => {
      const ops: DSUOp[] = [];
      for (let i = 0; i < Math.floor(n * 0.7); i++) ops.push(U(randInt(rng, 0, n - 1), randInt(rng, 0, n - 1)));
      for (let i = 0; i < Math.ceil(n / 3); i++) ops.push(C(randInt(rng, 0, n - 1), randInt(rng, 0, n - 1)));
      return { n, ops };
    },
  },
];

export function getDSUGenerator(id: string): DSUGenerator {
  const g = DSU_GENERATORS.find((x) => x.id === id);
  if (!g) throw new Error(`Unknown workload "${id}"`);
  return g;
}

export const generateDSU = (id: string, n: number, seed: number): DSUWorkload =>
  getDSUGenerator(id).generate(Math.max(2, Math.min(MAX_DSU_ELEMENTS, Math.floor(n))), mulberry32(seed));

export const formatDSUOp = (o: DSUOp) => (o.type === OP_FIND ? `find ${o.a}` : `${DSU_OP_NAMES[o.type]} ${o.a} ${o.b}`);

export type DSUParseResult = { ok: true; workload: DSUWorkload } | { ok: false; error: string };

const WORDS: Record<string, DSUOp['type']> = {
  union: OP_UNION, u: OP_UNION, merge: OP_UNION, join: OP_UNION,
  find: OP_FIND, f: OP_FIND,
  connected: OP_CONNECTED, c: OP_CONNECTED, same: OP_CONNECTED, '?': OP_CONNECTED,
};

/**
 * "union 1 2", "find 3", "connected 1 4" (also u/f/c), separated by commas or new lines.
 * "elements 10" sets the number of elements; otherwise it is the largest element + 1.
 * Elements are whole numbers from 0.
 */
export function parseDSU(text: string, minElements = 2): DSUParseResult {
  const ops: DSUOp[] = [];
  let declared = -1;
  const parts = text.replace(/#.*$/gm, '').split(/[,;\n]+/).map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    const t = part.split(/\s+/);
    const word = t[0].toLowerCase();
    if (word === 'elements' || word === 'n') {
      if (t.length !== 2 || !/^\d+$/.test(t[1])) return { ok: false, error: `Write the element count as "elements 10".` };
      declared = Number(t[1]);
      continue;
    }
    const type = WORDS[word];
    if (type === undefined) return { ok: false, error: `Couldn't read "${part}". Use "union 1 2", "find 3" or "connected 1 4".` };
    const want = type === OP_FIND ? 2 : 3;
    if (t.length !== want || !t.slice(1).every((x) => /^\d+$/.test(x))) {
      return { ok: false, error: `"${part}": ${DSU_OP_NAMES[type]} takes ${want - 1} element number${want === 2 ? '' : 's'}.` };
    }
    ops.push({ type, a: Number(t[1]), b: type === OP_FIND ? -1 : Number(t[2]) });
    if (ops.length > MAX_DSU_OPS) return { ok: false, error: `Too many operations: the limit is ${MAX_DSU_OPS.toLocaleString()}.` };
  }
  if (!ops.length) return { ok: false, error: 'No operations found. Try "union 1 2, find 1".' };
  const largest = Math.max(...ops.flatMap((o) => [o.a, o.b]));
  const n = declared >= 0 ? declared : Math.max(minElements, largest + 1);
  if (largest >= n) return { ok: false, error: `Element ${largest} is out of range for ${n} elements (0 to ${n - 1}).` };
  if (n > MAX_DSU_ELEMENTS) return { ok: false, error: `Too many elements: the limit is ${MAX_DSU_ELEMENTS.toLocaleString()}.` };
  return { ok: true, workload: { n, ops } };
}
