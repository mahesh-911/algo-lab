/**
 * Pseudocode that lives next to the code it describes. An algorithm declares its lines with names,
 * then calls `ctx.line(L.name)` before each operation; the recorder stores the current line with
 * every step, so the panel can highlight exactly where a step came from.
 *
 *   const { code, L } = pseudo({
 *     loop: 'for i ← 1 to n − 1',
 *     cmp:  '  compare a[i] with a[i − 1]',
 *   });
 *
 * Keys keep their order, so they become line numbers. Indent with two spaces per level.
 * Keys starting with `_` are context lines (a loop header, a function signature) that never carry a
 * step; tests check that every other line is reached and that steps only come from those lines.
 */
export interface Pseudocode { lines: readonly string[]; stepped: readonly boolean[] }

export const NO_LINE = -1;

export function pseudo<K extends string>(spec: Record<K, string>): { code: Pseudocode; L: Record<K, number> } {
  const keys = Object.keys(spec) as K[];
  const L = {} as Record<K, number>;
  keys.forEach((k, i) => { L[k] = i; });
  return { code: { lines: keys.map((k) => spec[k]), stepped: keys.map((k) => !k.startsWith('_')) }, L };
}
