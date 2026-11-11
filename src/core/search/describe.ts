import type { SearchAlgorithm } from '../../algorithms/searchTypes';
import type { EventView } from '../engine/EventTape';
import { SEV, type SearchInput } from './types';

const show = (c: string | undefined) => (c === undefined ? '?' : c === ' ' ? '␣' : c === '\n' ? '↵' : c);
const q = (c: string | undefined) => `‘${show(c)}’`;
const fmt = (x: number) => x.toLocaleString();

export function describeSearchEvent(ev: EventView | undefined, algo: SearchAlgorithm, input: SearchInput): string {
  if (!ev) return input.kind === 'array' ? `Start: look for ${fmt(input.target)}` : `Start: find “${input.pattern}”`;
  if (input.kind === 'array') {
    const t = fmt(input.target);
    switch (ev.kind) {
      case SEV.probe: return `Compare a[${ev.a}] = ${fmt(ev.v)} with ${t}: ${ev.b < 0 ? 'smaller' : ev.b > 0 ? 'larger' : 'equal'}`;
      case SEV.range: return ev.a >= ev.b ? 'No candidates left' : `Candidates are now a[${ev.a}] to a[${ev.b - 1}] (${fmt(ev.b - ev.a)} left)`;
      case SEV.answer:
        if (algo.id === 'lower-bound' || algo.id === 'upper-bound') {
          const where = ev.a >= input.values.length ? 'past the end (n)' : `index ${ev.a}`;
          return `Answer: ${where}${ev.b ? '' : `; ${t} is not in the array`}`;
        }
        return ev.b ? `Found ${t} at index ${ev.a}` : `${t} is not in the array`;
      default: return 'Step';
    }
  }
  const { text, pattern } = input;
  switch (ev.kind) {
    case SEV.preCmp: return `Prefix table: does pattern[${ev.a}] ${q(pattern[ev.a])} extend the prefix of length ${ev.b} (next ${q(pattern[ev.b])})? ${ev.c ? 'Yes' : 'No'}`;
    case SEV.preSet:
      return algo.id === 'horspool'
        ? `Shift table: if the window ends in ${q(pattern[ev.a])}, slide ${ev.v} (its last place before the end is ${ev.a})`
        : `Prefix table[${ev.a}] = ${ev.v}: the first ${ev.v} characters also end at position ${ev.a}`;
    case SEV.preDone: return algo.id === 'horspool' ? `Shift table ready; any other character means slide by ${pattern.length}` : 'Prefix table ready';
    case SEV.align:
      if (ev.c < 0) return `Put the pattern under position ${ev.a}`;
      if (algo.id === 'kmp' && ev.b > 0) return `Slide to ${ev.a}: the prefix table says the first ${ev.b} characters still match, so skip comparing them`;
      if (algo.id === 'horspool' && ev.v >= 0) {
        const c = String.fromCharCode(ev.v);
        return `The window ended in ${q(c)}: ${pattern.slice(0, -1).includes(c) ? 'line up its last copy in the pattern' : 'it’s not in the pattern, so jump past it'}, slide by ${ev.a - ev.c} to ${ev.a}`;
      }
      return `Slide by ${ev.a - ev.c} to position ${ev.a}`;
    case SEV.cmp: return `Compare text[${ev.a}] ${q(text[ev.a])} with pattern[${ev.b}] ${q(pattern[ev.b])}: ${ev.c ? 'match' : 'mismatch'}`;
    case SEV.hash:
      if (ev.b === 0) return `Pattern hash after ${ev.c + 1} character${ev.c ? 's' : ''}: ${ev.v}`;
      if (ev.b === 1) return `First window hash after ${ev.c + 1} character${ev.c ? 's' : ''}: ${ev.v}`;
      return `Roll the hash: drop ${q(text[ev.a - 1])}, add ${q(text[ev.c])} → ${ev.v}`;
    case SEV.spurious: return `The hashes were equal but the characters differ: a spurious hit`;
    case SEV.found: return `Match at position ${ev.a}`;
    case SEV.done: return ev.a === 0 ? 'Done: no matches' : `Done: ${fmt(ev.a)} match${ev.a === 1 ? '' : 'es'}`;
    default: return 'Step';
  }
}

/** One-paragraph takeaways for the inspector when a run finishes. */
export function summarizeSearch(algo: SearchAlgorithm, input: SearchInput, counters: Float64Array): string[] {
  const cmp = counters[0];
  if (input.kind === 'array') {
    const n = input.values.length, log = Math.ceil(Math.log2(n + 1));
    return algo.id === 'linear'
      ? [`${fmt(cmp)} comparisons for ${fmt(n)} elements. Binary search needs at most ${log} on sorted data.`]
      : [`${fmt(cmp)} comparisons for ${fmt(n)} elements; the limit is ⌈log₂(n + 1)⌉ = ${log}.`];
  }
  const n = input.text.length, m = input.pattern.length;
  const out = [`${fmt(cmp)} character comparisons for a ${fmt(n)}-character text: ${(cmp / Math.max(1, n)).toFixed(2)} per text character.`];
  if (algo.id === 'naive') out.push(`The worst case is (n − m + 1) · m = ${fmt((n - m + 1) * m)}.`);
  if (algo.id === 'kmp') out.push(`KMP never compares more than 2n = ${fmt(2 * n)} times in the search phase.`);
  if (algo.id === 'horspool' && cmp < n) out.push('Fewer comparisons than characters: it skipped parts of the text entirely.');
  if (algo.id === 'rabin-karp') out.push(`${fmt(counters[4])} spurious hash hit${counters[4] === 1 ? '' : 's'} (mod ${101}); a bigger modulus makes them rarer.`);
  return out;
}
