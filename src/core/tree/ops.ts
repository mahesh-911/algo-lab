import { mulberry32, type Rng } from '../generators';
import { MAX_TREE_OPS, OP_DELETE, OP_INSERT, OP_NAMES, OP_SEARCH, type Op } from './types';

export interface OpsGenerator { id: string; name: string; generate(n: number, rng: Rng): Op[] }

const randInt = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
function shuffle<T>(a: T[], rng: Rng): T[] { for (let i = a.length - 1; i > 0; i--) { const j = randInt(rng, 0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }
/** n distinct keys from a range that keeps labels short. */
function distinctKeys(n: number, rng: Rng): number[] {
  const hi = Math.max(99, n * 4);
  const set = new Set<number>();
  while (set.size < n) set.add(randInt(rng, 1, hi));
  return [...set];
}
const ins = (k: number): Op => ({ type: OP_INSERT, key: k });
const del = (k: number): Op => ({ type: OP_DELETE, key: k });
const find = (k: number): Op => ({ type: OP_SEARCH, key: k });

export const OPS_GENERATORS: OpsGenerator[] = [
  { id: 'random', name: 'Random inserts', generate: (n, rng) => distinctKeys(n, rng).map(ins) },
  { id: 'sorted', name: 'Sorted inserts (worst for BST)', generate: (n) => Array.from({ length: n }, (_, i) => ins((i + 1) * 10)) },
  {
    id: 'mixed', name: 'Inserts, then searches and deletes', generate: (n, rng) => {
      const keys = distinctKeys(n, rng);
      const rest: Op[] = [];
      for (const k of shuffle(keys.slice(), rng).slice(0, Math.ceil(n / 2))) rest.push(rng() < 0.5 ? find(k) : del(k));
      rest.push(find(Math.max(...keys) + 1)); // one search that misses
      return [...keys.map(ins), ...shuffle(rest, rng)];
    },
  },
  {
    id: 'delete-all', name: 'Insert all, then delete all', generate: (n, rng) => {
      const keys = distinctKeys(n, rng);
      return [...keys.map(ins), ...shuffle(keys.slice(), rng).map(del)];
    },
  },
];

export function getOpsGenerator(id: string): OpsGenerator {
  const g = OPS_GENERATORS.find((x) => x.id === id);
  if (!g) throw new Error(`Unknown workload "${id}"`);
  return g;
}

export const generateOps = (id: string, n: number, seed: number) => getOpsGenerator(id).generate(Math.max(1, Math.floor(n)), mulberry32(seed));

export const formatOp = (o: Op) => `${OP_NAMES[o.type]} ${o.key}`;
export const formatOps = (ops: readonly Op[]) => ops.map(formatOp).join('\n');

export type OpsParseResult = { ok: true; ops: Op[] } | { ok: false; error: string };

const WORDS: Record<string, Op['type']> = {
  insert: OP_INSERT, ins: OP_INSERT, i: OP_INSERT, add: OP_INSERT, '+': OP_INSERT,
  delete: OP_DELETE, del: OP_DELETE, d: OP_DELETE, remove: OP_DELETE, '-': OP_DELETE,
  search: OP_SEARCH, find: OP_SEARCH, s: OP_SEARCH, f: OP_SEARCH, '?': OP_SEARCH,
};

/**
 * Accepts "insert 5", "delete 5", "search 5" (also i/d/s, +5/−5/?5, add/remove/find),
 * separated by commas, semicolons or new lines. A bare number means insert.
 * "insert 1..10" inserts a range. Keys are whole numbers.
 */
export function parseOps(text: string): OpsParseResult {
  const ops: Op[] = [];
  const parts = text.replace(/#.*$/gm, '').split(/[,;\n]+/).map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    const m = /^(?:([a-z]+)\s+|([+?-])\s*)?(-?\d+)(?:\s*\.\.\s*(-?\d+))?$/i.exec(part);
    if (!m) return { ok: false, error: `Couldn't read "${part}". Use e.g. "insert 5", "delete 5", "search 5", or +5 −5 ?5.` };
    const word = (m[1] ?? m[2] ?? 'insert').toLowerCase();
    const type = WORDS[word];
    if (type === undefined) return { ok: false, error: `Unknown operation "${word}" in "${part}". Use insert, delete or search.` };
    const a = Number(m[3]), b = m[4] === undefined ? a : Number(m[4]);
    const step = a <= b ? 1 : -1;
    for (let k = a; ; k += step) {
      ops.push({ type, key: k });
      if (ops.length > MAX_TREE_OPS) return { ok: false, error: `Too many operations: the limit is ${MAX_TREE_OPS.toLocaleString()}.` };
      if (k === b) break;
    }
  }
  if (!ops.length) return { ok: false, error: 'No operations found. Try "insert 50, insert 30, delete 50".' };
  return { ok: true, ops };
}
