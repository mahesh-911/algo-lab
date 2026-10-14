import type { DPInput, DPKind } from './types';

export type DPParseResult = { ok: true; input: DPInput } | { ok: false; error: string };

export const DP_EXAMPLES: Record<DPKind, string> = {
  fib: '20',
  strings: 'kitten\nsitting',
  knapsack: '# first line: capacity, then one item per line: weight value\n10\n5 10\n4 40\n6 30\n3 50',
  coins: '# first line: coin values, second line: amount\n1 3 4\n6',
};

export const DP_FORMAT_HELP: Record<DPKind, string> = {
  fib: 'A single whole number n.',
  strings: 'Two lines: the first string, then the second (spaces count as characters).',
  knapsack: 'First line: the bag’s capacity. Then one item per line: weight value (whole numbers).',
  coins: 'First line: coin values. Second line: the amount (whole numbers).',
};

const lines = (text: string) => text.split(/\r?\n/).map((l, i) => ({ n: i + 1, text: l.replace(/#.*$/, '').trim() })).filter((l) => l.text);
const ints = (s: string) => s.replace(/^[a-z ]*:/i, '').split(/[\s,]+/).filter(Boolean);
const isInt = (t: string) => /^\d+$/.test(t);

/** Parses custom input for a DP kind. `maxSize` is the algorithm's size limit (e.g. n ≤ 25 for plain recursion). */
export function parseDP(kind: DPKind, text: string, maxSize: number): DPParseResult {
  const L = lines(text);
  switch (kind) {
    case 'fib': {
      const t = L[0]?.text ?? '';
      if (!isInt(t)) return { ok: false, error: 'Enter a single whole number, like 20.' };
      const n = Number(t);
      if (n > maxSize) return { ok: false, error: `n can be at most ${maxSize} for this algorithm.` };
      return { ok: true, input: { kind, n } };
    }
    case 'strings': {
      // Keep spaces inside strings; only comment lines and blank lines are dropped.
      const raw = text.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('#'));
      if (raw.length < 2) return { ok: false, error: 'Enter two lines: the first string, then the second.' };
      const [a, b] = [raw[0].trim(), raw[1].trim()];
      if (a.length > maxSize || b.length > maxSize) return { ok: false, error: `Each string can be at most ${maxSize} characters.` };
      return { ok: true, input: { kind, a, b } };
    }
    case 'knapsack': {
      if (L.length < 2) return { ok: false, error: 'Enter the capacity on the first line, then at least one item as: weight value.' };
      const cap = ints(L[0].text);
      if (cap.length !== 1 || !isInt(cap[0])) return { ok: false, error: `Line ${L[0].n}: the capacity should be one whole number.` };
      const items: { w: number; v: number }[] = [];
      for (const l of L.slice(1)) {
        const t = ints(l.text);
        if (t.length !== 2 || !t.every(isInt)) return { ok: false, error: `Line ${l.n}: expected "weight value" as two whole numbers.` };
        items.push({ w: Number(t[0]), v: Number(t[1]) });
      }
      if (items.length > maxSize) return { ok: false, error: `At most ${maxSize} items.` };
      return { ok: true, input: { kind, items, capacity: Number(cap[0]) } };
    }
    case 'coins': {
      if (L.length < 2) return { ok: false, error: 'Enter coin values on the first line and the amount on the second.' };
      const cs = ints(L[0].text), am = ints(L[1].text);
      if (!cs.length || !cs.every(isInt) || cs.some((c) => Number(c) === 0)) return { ok: false, error: `Line ${L[0].n}: coin values must be positive whole numbers.` };
      if (am.length !== 1 || !isInt(am[0])) return { ok: false, error: `Line ${L[1].n}: the amount should be one whole number.` };
      const amount = Number(am[0]);
      if (amount > maxSize) return { ok: false, error: `The amount can be at most ${maxSize}.` };
      return { ok: true, input: { kind, coins: [...new Set(cs.map(Number))].sort((x, y) => x - y), amount } };
    }
  }
}
