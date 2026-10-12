/**
 * Parses user-supplied numbers in almost any common format:
 *   5 3 8 1            (spaces)
 *   5, 3, 8, 1         (commas)
 *   [5, 3, 8, 1]       (JSON / Python / JS array)
 *   one per line       (column pasted from Excel or a file)
 *   5; 3; 8; 1         (semicolons)
 * Separators can be mixed. Decimals, negatives and exponents (1e3) are allowed.
 */
export const MAX_CUSTOM_N = 5_000_000;

const SEPARATORS = /[\s,;[\]()]+/;
const TOKEN = /[^\s,;[\]()]+/g;
const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

export interface ParseStats { n: number; min: number; max: number; allIntegers: boolean; unique: number }
export type ParseResult =
  | { ok: true; values: number[]; stats: ParseStats }
  | { ok: false; error: string };

function lineOf(text: string, index: number): number {
  let line = 1;
  for (let k = 0; k < index; k++) if (text.charCodeAt(k) === 10) line++;
  return line;
}

export function parseNumbers(text: string): ParseResult {
  if (text.split(SEPARATORS).every((t) => t === '')) {
    return { ok: false, error: 'No numbers found. Paste numbers separated by commas, spaces or new lines.' };
  }

  const values: number[] = [];
  for (const m of text.matchAll(TOKEN)) {
    const token = m[0];
    const v = Number(token);
    if (!NUMBER.test(token) || !Number.isFinite(v)) {
      const shown = token.length > 20 ? `${token.slice(0, 20)}…` : token;
      return {
        ok: false,
        error: `"${shown}" on line ${lineOf(text, m.index ?? 0)} is not a number (item ${values.length + 1}). Remove it and try again.`,
      };
    }
    values.push(v);
    if (values.length > MAX_CUSTOM_N) {
      return { ok: false, error: `Too many numbers: the limit is ${MAX_CUSTOM_N.toLocaleString()}.` };
    }
  }

  let min = Infinity, max = -Infinity, allIntegers = true;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
    if (allIntegers && !Number.isInteger(v)) allIntegers = false;
  }
  return { ok: true, values, stats: { n: values.length, min, max, allIntegers, unique: new Set(values).size } };
}
