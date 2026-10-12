export type Rng = () => number;

/** Small, fast, seedable PRNG. Same seed => same input => reproducible bugs. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const randInt = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
const range1 = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

export interface InputGenerator { id: string; name: string; generate(n: number, rng: Rng): number[] }

export const GENERATORS: InputGenerator[] = [
  { id: 'random', name: 'Random', generate: (n, rng) => Array.from({ length: n }, () => randInt(rng, 1, n)) },
  { id: 'sorted', name: 'Sorted', generate: (n) => range1(n) },
  { id: 'reversed', name: 'Reversed', generate: (n) => range1(n).reverse() },
  {
    id: 'nearly-sorted', name: 'Nearly sorted',
    generate: (n, rng) => {
      const a = range1(n);
      for (let s = 0; s < Math.max(1, Math.floor(n * 0.05)) && n > 1; s++) {
        const i = randInt(rng, 0, n - 1), j = Math.min(n - 1, i + randInt(rng, 1, 10));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
  },
  {
    id: 'few-unique', name: 'Few unique',
    generate: (n, rng) => Array.from({ length: n }, () => randInt(rng, 1, 4) * Math.max(1, Math.floor(n / 4))),
  },
  { id: 'all-equal', name: 'All equal', generate: (n) => new Array<number>(n).fill(Math.max(1, Math.ceil(n / 2))) },
  {
    id: 'organ-pipe', name: 'Organ pipe',
    generate: (n) => Array.from({ length: n }, (_, i) => (i < n / 2 ? 2 * i + 1 : 2 * (n - i))),
  },
  {
    id: 'sawtooth', name: 'Sawtooth',
    generate: (n) => {
      const t = Math.max(2, Math.floor(n / 8));
      return Array.from({ length: n }, (_, i) => Math.max(1, Math.floor((((i % t) + 1) * n) / t)));
    },
  },
  { id: 'negatives', name: 'With negatives', generate: (n, rng) => Array.from({ length: n }, () => randInt(rng, -n, n)) },
];

export function getGenerator(id: string): InputGenerator {
  const g = GENERATORS.find((x) => x.id === id);
  if (!g) throw new Error(`Unknown generator "${id}"`);
  return g;
}

export function generateInput(id: string, n: number, seed: number): number[] {
  return getGenerator(id).generate(n, mulberry32(seed));
}

export const randomSeed = () => Math.floor(Math.random() * 2 ** 31);
