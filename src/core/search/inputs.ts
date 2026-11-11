import { mulberry32, type Rng } from '../generators';
import { parseNumbers } from '../parseNumbers';
import { MAX_ARRAY, MAX_PATTERN, MAX_TEXT } from './types';

const randInt = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

// ---- Arrays (always sorted) ----
export interface ArrayGenerator { id: string; name: string; generate(n: number, rng: Rng): number[] }

export const ARRAY_GENERATORS: ArrayGenerator[] = [
  { id: 'random', name: 'Random sorted', generate: (n, rng) => Array.from({ length: n }, () => randInt(rng, 1, 3 * n)).sort((a, b) => a - b) },
  {
    id: 'distinct', name: 'Distinct, evenly spread', generate: (n, rng) => {
      let x = randInt(rng, 1, 5);
      return Array.from({ length: n }, () => (x += randInt(rng, 1, 4)));
    },
  },
  {
    id: 'duplicates', name: 'Long runs of duplicates', generate: (n, rng) => {
      const groups = Math.max(2, Math.round(Math.sqrt(n) / 2));
      return Array.from({ length: n }, () => randInt(rng, 1, groups) * 10).sort((a, b) => a - b);
    },
  },
];

export const getArrayGenerator = (id: string) => {
  const g = ARRAY_GENERATORS.find((x) => x.id === id);
  if (!g) throw new Error(`Unknown array input "${id}"`);
  return g;
};
export const generateArray = (id: string, n: number, seed: number) =>
  getArrayGenerator(id).generate(Math.max(1, Math.min(MAX_ARRAY, Math.floor(n))), mulberry32(seed));

/** A target that is in the array, or one that isn't (between two values, or past either end). */
export function pickTarget(values: readonly number[], present: boolean, seed: number): number {
  const rng = mulberry32(seed ^ 0x5bd1e995);
  if (present) return values[Math.floor(rng() * values.length)];
  const have = new Set(values);
  const lo = values[0] - 1, hi = values[values.length - 1] + 1;
  for (let tries = 0; tries < 200; tries++) {
    const x = randInt(rng, lo, hi);
    if (!have.has(x)) return x;
  }
  return hi;
}

export type ArrayParseResult = { ok: true; values: number[]; wasSorted: boolean } | { ok: false; error: string };
export function parseArray(text: string): ArrayParseResult {
  const r = parseNumbers(text);
  if (!r.ok) return r;
  if (r.values.length > MAX_ARRAY) return { ok: false, error: `That is ${r.values.length.toLocaleString()} numbers; the limit is ${MAX_ARRAY.toLocaleString()}.` };
  const values = r.values.slice();
  const wasSorted = values.every((v, i) => i === 0 || values[i - 1] <= v);
  values.sort((a, b) => a - b);
  return { ok: true, values, wasSorted };
}

// ---- Text ----
export interface TextGenerator { id: string; name: string; note: string; generate(n: number, rng: Rng): { text: string; pattern: string } }

const PROSE = 'a search engine reads the query, looks up each word in an inverted index, and ranks the pages that '
  + 'contain them. inside that index, the words themselves are found with string search: the same problem as '
  + 'finding a pattern in a text. the simplest method slides the pattern along one position at a time and '
  + 'compares character by character. smarter methods remember what they have already seen, skip ahead using '
  + 'the last character of the window, or compare cheap hashes before comparing the characters themselves. ';

const repeatTo = (s: string, n: number) => s.repeat(Math.ceil(n / s.length)).slice(0, n);

export const TEXT_GENERATORS: TextGenerator[] = [
  {
    id: 'prose', name: 'English text', note: 'Typical text: every method is fast; Horspool skips the most.',
    generate: (n) => ({ text: repeatTo(PROSE, n), pattern: 'search' }),
  },
  {
    id: 'dna', name: 'Random DNA', note: 'A 4-letter alphabet: many partial matches, short Horspool shifts.',
    generate: (n, rng) => {
      const text = Array.from({ length: n }, () => 'ACGT'[randInt(rng, 0, 3)]).join('');
      const m = Math.min(8, n), at = randInt(rng, 0, n - m);
      return { text, pattern: text.slice(at, at + m) };
    },
  },
  {
    id: 'worst-naive', name: 'aaaa…, pattern aaaaaaab', note: 'Worst case for naive search: every alignment matches m − 1 characters before failing.',
    generate: (n) => ({ text: 'a'.repeat(n), pattern: 'aaaaaaab' }),
  },
  {
    id: 'worst-horspool', name: 'aaaa…, pattern baaaaaaa', note: 'Worst case for Horspool: it compares from the right, so it matches 7 characters every time and then shifts by only 1.',
    generate: (n) => ({ text: 'a'.repeat(n), pattern: 'baaaaaaa' }),
  },
  {
    id: 'periodic', name: 'abababab…, pattern abababac', note: 'A repetitive pattern: KMP’s prefix table lets it keep 6 matched characters after each failure.',
    generate: (n) => ({ text: repeatTo('ab', n), pattern: 'abababac' }),
  },
];

export const getTextGenerator = (id: string) => {
  const g = TEXT_GENERATORS.find((x) => x.id === id);
  if (!g) throw new Error(`Unknown text input "${id}"`);
  return g;
};
export const generateText = (id: string, n: number, seed: number) =>
  getTextGenerator(id).generate(Math.max(1, Math.min(MAX_TEXT, Math.floor(n))), mulberry32(seed));

export function checkText(text: string, pattern: string): string | null {
  if (!pattern.length) return 'Type a pattern to search for.';
  if (pattern.length > MAX_PATTERN) return `The pattern is ${pattern.length} characters; the limit is ${MAX_PATTERN}.`;
  if (!text.length) return 'The text is empty.';
  if (text.length > MAX_TEXT) return `The text is ${text.length.toLocaleString()} characters; the limit is ${MAX_TEXT.toLocaleString()}.`;
  return null;
}
