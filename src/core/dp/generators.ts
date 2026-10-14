import { mulberry32, type Rng } from '../generators';
import type { DPInput, DPKind } from './types';

export interface DPGenerator {
  id: string;
  name: string;
  kind: DPKind;
  seeded: boolean;
  generate(size: number, rng: Rng): DPInput;
}

/** What "size" means for each kind, and sensible defaults. */
export const SIZE_INFO: Record<DPKind, { label: string; initial: number; min: number }> = {
  fib: { label: 'n', initial: 12, min: 0 },
  strings: { label: 'Length', initial: 8, min: 1 },
  knapsack: { label: 'Items', initial: 6, min: 1 },
  coins: { label: 'Amount', initial: 18, min: 0 },
};

const randInt = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
const randString = (rng: Rng, n: number, alphabet: string) => Array.from({ length: n }, () => alphabet[randInt(rng, 0, alphabet.length - 1)]).join('');

export const DP_GENERATORS: DPGenerator[] = [
  { id: 'fib', name: 'n', kind: 'fib', seeded: false, generate: (n) => ({ kind: 'fib', n }) },
  {
    id: 'dna', name: 'Random DNA', kind: 'strings', seeded: true,
    generate: (n, rng) => ({ kind: 'strings', a: randString(rng, n, 'ACGT'), b: randString(rng, Math.max(1, n + randInt(rng, -2, 2)), 'ACGT') }),
  },
  {
    id: 'mutated', name: 'Similar words', kind: 'strings', seeded: true,
    generate: (n, rng) => {
      const a = randString(rng, n, 'abcdefghilmnoprstu');
      let b = '';
      for (const ch of a) {
        const r = rng();
        if (r < 0.12) continue;                                     // delete
        if (r < 0.24) { b += randString(rng, 1, 'abcdefghilmnoprstu'); continue; } // change
        b += ch;
        if (r > 0.9) b += randString(rng, 1, 'abcdefghilmnoprstu');  // insert
      }
      return { kind: 'strings', a, b: b || a[0] };
    },
  },
  {
    id: 'items', name: 'Random items', kind: 'knapsack', seeded: true,
    generate: (n, rng) => {
      const items = Array.from({ length: n }, () => ({ w: randInt(rng, 1, 12), v: randInt(rng, 1, 30) }));
      const total = items.reduce((s, it) => s + it.w, 0);
      return { kind: 'knapsack', items, capacity: Math.max(1, Math.round(total * 0.4)) };
    },
  },
  { id: 'coins-us', name: 'Coins 1, 5, 10, 25', kind: 'coins', seeded: false, generate: (n) => ({ kind: 'coins', coins: [1, 5, 10, 25], amount: n }) },
  { id: 'coins-tricky', name: 'Coins 1, 3, 4 (greedy fails)', kind: 'coins', seeded: false, generate: (n) => ({ kind: 'coins', coins: [1, 3, 4], amount: n }) },
  { id: 'coins-gaps', name: 'Coins 5, 7 (some impossible)', kind: 'coins', seeded: false, generate: (n) => ({ kind: 'coins', coins: [5, 7], amount: n }) },
];

export const generatorsFor = (kind: DPKind) => DP_GENERATORS.filter((g) => g.kind === kind);

export function getDPGenerator(id: string): DPGenerator {
  const g = DP_GENERATORS.find((x) => x.id === id);
  if (!g) throw new Error(`Unknown DP input type "${id}"`);
  return g;
}

export function generateDPInput(id: string, size: number, seed: number): DPInput {
  return getDPGenerator(id).generate(Math.max(0, Math.floor(size)), mulberry32(seed));
}
