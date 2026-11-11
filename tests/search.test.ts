import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { EventTape, initialState } from '../src/core/engine/EventTape';
import { buildEventCheckpoints, EventTimeline } from '../src/core/engine/EventTimeline';
import { describeSearchEvent, summarizeSearch } from '../src/core/search/describe';
import { ARRAY_GENERATORS, checkText, generateArray, generateText, parseArray, pickTarget, TEXT_GENERATORS } from '../src/core/search/inputs';
import { countSearch, getSearchAlgorithm, listSearchAlgorithms, traceSearch } from '../src/core/search/SearchRunner';
import {
  AM_ANSWER, AM_FOUND, AMETA, AUX, C_CMP, C_MATCHES, C_PRE, C_SPURIOUS, C_WINDOWS, SEARCH_COUNTERS, SEV, TFOUND, TM_MATCHES, TM_SHIFT, TMETA,
  type ArrayInput, type TextInput,
} from '../src/core/search/types';
import { horspoolTable, prefixTable } from '../src/algorithms/search/text';

const textAlgos = listSearchAlgorithms().filter((a) => a.kind === 'text');
const arrayAlgos = listSearchAlgorithms().filter((a) => a.kind === 'array');

/** Every start position of pattern in text, overlapping ones included. */
function occurrences(text: string, pattern: string): number[] {
  const out: number[] = [];
  for (let i = text.indexOf(pattern); i >= 0; i = text.indexOf(pattern, i + 1)) out.push(i);
  return out;
}

/** Replays a run, checking each frame, and returns the match positions it reported. */
function replayText(id: string, input: TextInput) {
  const algo = getSearchAlgorithm(id);
  const { tape, specs, state } = traceSearch(algo, input);
  const T = new EventTape(tape), st = initialState(specs);
  const n = input.text.length, m = input.pattern.length, found: number[] = [];
  let shift = -1;
  for (let k = 0; k < T.length; k++) {
    const ev = T.event(k);
    T.apply(st, k);
    expect(describeSearchEvent(ev, algo, input)).not.toMatch(/undefined|NaN/);
    if (ev.kind === SEV.align) {
      expect(ev.a, 'shifts only move right').toBeGreaterThan(shift);
      expect(ev.a + m, 'alignment fits').toBeLessThanOrEqual(n);
      // characters KMP skips comparing really do match
      for (let j = 0; j < ev.b; j++) expect(input.text[ev.a + j]).toBe(input.pattern[j]);
      shift = ev.a;
      expect(st[TMETA][TM_SHIFT]).toBe(shift);
    }
    if (ev.kind === SEV.cmp) {
      expect(ev.a - ev.b, 'compares inside the current alignment').toBe(shift);
      expect(ev.c === 1).toBe(input.text[ev.a] === input.pattern[ev.b]);
    }
    if (ev.kind === SEV.found) { expect(ev.a).toBe(shift); found.push(ev.a); }
  }
  st.forEach((arr, i) => expect(Array.from(arr), `replay matches the run (array ${i})`).toEqual(Array.from(state[i])));
  return { found, state, T, specs };
}

const textArb = fc.tuple(fc.stringMatching(/^[ab]{0,40}$/), fc.stringMatching(/^[ab]{1,9}$/)).filter(([t, p]) => t.length > 0 || p.length > 0)
  .map(([text, pattern]) => ({ kind: 'text' as const, text: text || 'a', pattern }));

describe.each(textAlgos.map((a) => [a.name, a.id] as const))('%s', (_name, id) => {
  it('finds exactly the occurrences a reference finds, overlapping included; every frame is consistent', () => {
    fc.assert(fc.property(textArb, (input) => {
      const { found, state } = replayText(id, input);
      const want = occurrences(input.text, input.pattern);
      expect(found).toEqual(want);
      expect(state[TMETA][TM_MATCHES]).toBe(want.length);
      // the "found" layer covers exactly the matched characters
      const cover = new Array(input.text.length).fill(0);
      for (const s of want) for (let j = 0; j < input.pattern.length; j++) cover[s + j]++;
      expect(Array.from(state[TFOUND])).toEqual(cover);
    }), { numRuns: 400 });
  });

  it('every built-in input, and a pattern longer than the text', () => {
    for (const g of TEXT_GENERATORS) for (const n of [1, 9, 300]) {
      const input = { kind: 'text' as const, ...generateText(g.id, n, 4) };
      expect(replayText(id, input).found).toEqual(occurrences(input.text, input.pattern));
    }
    expect(replayText(id, { kind: 'text', text: 'abc', pattern: 'abcd' }).found).toEqual([]);
  });
});

describe('text search costs', () => {
  const cost = (id: string, input: TextInput) => countSearch(getSearchAlgorithm(id), input).counters;
  const gen = (g: string, n = 1000) => ({ kind: 'text' as const, ...generateText(g, n, 1) });

  it('naive hits (n − m + 1)·m on its worst case; KMP stays within 2n there', () => {
    const w = gen('worst-naive'), n = 1000, m = 8;
    expect(cost('naive', w)[C_CMP]).toBe((n - m + 1) * m);
    expect(cost('kmp', w)[C_CMP]).toBeLessThanOrEqual(2 * n);
  });

  it('KMP never makes more than 2n search comparisons, on any input', () => {
    fc.assert(fc.property(textArb, (input) => {
      expect(cost('kmp', input)[C_CMP]).toBeLessThanOrEqual(2 * input.text.length);
    }), { numRuns: 300 });
  });

  it('Horspool skips most of ordinary text but degrades to n·m on its worst case', () => {
    expect(cost('horspool', gen('prose'))[C_CMP]).toBeLessThan(400);
    expect(cost('horspool', gen('worst-horspool'))[C_CMP]).toBe(993 * 8);
    expect(cost('naive', gen('worst-horspool'))[C_CMP]).toBe(993);
  });

  it('Rabin–Karp tries every alignment, compares characters only on hash hits, and reports spurious hits', () => {
    const input = gen('dna', 3000), c = cost('rabin-karp', input);
    expect(c[C_WINDOWS]).toBe(3000 - input.pattern.length + 1);
    expect(c[C_CMP]).toBeLessThan(400);
    let spurious = 0;
    for (let seed = 0; seed < 20 && !spurious; seed++) spurious += cost('rabin-karp', { kind: 'text', ...generateText('prose', 3000, seed), pattern: 'string search' })[C_SPURIOUS];
    expect(cost('rabin-karp', { kind: 'text', text: generateText('prose', 5000, 0).text, pattern: 'compares' })[C_SPURIOUS] + spurious).toBeGreaterThan(0);
  });

  it('the prefix table KMP builds step by step matches the definition, for any pattern', () => {
    const byDefinition = (p: string) => Array.from(p, (_, i) => {
      for (let k = i; k > 0; k--) if (p.slice(0, k) === p.slice(i + 1 - k, i + 1)) return k;
      return 0;
    });
    fc.assert(fc.property(fc.stringMatching(/^[ab]{1,14}$/), (pattern) => {
      expect(prefixTable(pattern)).toEqual(byDefinition(pattern));
      const { state } = traceSearch(getSearchAlgorithm('kmp'), { kind: 'text', text: pattern, pattern });
      expect(Array.from(state[AUX])).toEqual(byDefinition(pattern));
    }), { numRuns: 500 });
  });

  it('preprocessing: KMP builds the textbook prefix table in under 2m steps; Horspool’s table is m − 1 entries', () => {
    expect(prefixTable('abababca')).toEqual([0, 0, 1, 2, 3, 4, 0, 1]);
    expect(prefixTable('aabaaab')).toEqual([0, 1, 0, 1, 2, 2, 3]);
    const input = { kind: 'text' as const, text: 'x', pattern: 'abababca' };
    const { state } = traceSearch(getSearchAlgorithm('kmp'), { ...input, text: 'abababcaab' });
    expect(Array.from(state[AUX])).toEqual(prefixTable('abababca'));
    expect(cost('kmp', { ...input, text: 'abababcaab' })[C_PRE]).toBeLessThan(2 * 8 + 8);
    expect([...horspoolTable('search')]).toEqual([['s', 5], ['e', 4], ['a', 3], ['r', 2], ['c', 1]]);
    expect(cost('horspool', { kind: 'text', text: 'research', pattern: 'search' })[C_PRE]).toBe(5);
  });
});

describe.each(arrayAlgos.map((a) => [a.name, a.id] as const))('%s', (_name, id) => {
  const ref = (v: number[], x: number) => {
    const lower = v.findIndex((y) => y >= x), upper = v.findIndex((y) => y > x);
    return { lower: lower < 0 ? v.length : lower, upper: upper < 0 ? v.length : upper, first: v.indexOf(x) };
  };
  const arb = fc.tuple(fc.array(fc.integer({ min: 0, max: 20 }), { minLength: 1, maxLength: 60 }), fc.integer({ min: -2, max: 22 }))
    .map(([v, target]) => ({ kind: 'array' as const, values: v.sort((a, b) => a - b), target }));

  it('gives the right answer on any sorted array, within the comparison bound', () => {
    fc.assert(fc.property(arb, (input) => {
      const algo = getSearchAlgorithm(id);
      const { tape, specs, state } = traceSearch(algo, input);
      const r = ref(input.values, input.target), present = r.first >= 0, ans = state[AMETA][AM_ANSWER];
      if (id === 'linear') expect(ans).toBe(r.first);
      if (id === 'binary') expect(present ? input.values[ans] : ans).toBe(present ? input.target : -1);
      if (id === 'lower-bound') expect(ans).toBe(r.lower);
      if (id === 'upper-bound') expect(ans).toBe(r.upper);
      expect(state[AMETA][AM_FOUND]).toBe(present ? 1 : 0);
      const cmp = countSearch(algo, input).counters[C_CMP];
      if (id === 'linear') expect(cmp).toBe(present ? r.first + 1 : input.values.length);
      else expect(cmp).toBeLessThanOrEqual(Math.ceil(Math.log2(input.values.length + 1)));
      // the live range always contains the answer, and only shrinks
      const T = new EventTape(tape), st = initialState(specs);
      let lo = 0, hi = input.values.length;
      for (let k = 0; k < T.length; k++) {
        T.apply(st, k);
        const ev = T.event(k);
        expect(describeSearchEvent(ev, algo, input)).not.toMatch(/undefined|NaN/);
        if (ev.kind !== SEV.range) continue;
        expect(ev.a).toBeGreaterThanOrEqual(lo); expect(ev.b).toBeLessThanOrEqual(hi);
        lo = ev.a; hi = ev.b;
        const target = id === 'lower-bound' ? r.lower : id === 'upper-bound' ? r.upper : r.first;
        if (id !== 'binary' && target >= 0) { expect(target).toBeGreaterThanOrEqual(lo); expect(target).toBeLessThanOrEqual(hi); }
      }
    }), { numRuns: 400 });
  });
});

describe('inputs', () => {
  it('generated arrays are sorted and targets are present or absent as asked', () => {
    for (const g of ARRAY_GENERATORS) for (const n of [1, 2, 50, 5000]) {
      const v = generateArray(g.id, n, 7);
      expect(v).toHaveLength(n);
      for (let i = 1; i < v.length; i++) expect(v[i - 1]).toBeLessThanOrEqual(v[i]);
      for (let seed = 0; seed < 10; seed++) {
        expect(v).toContain(pickTarget(v, true, seed));
        expect(v).not.toContain(pickTarget(v, false, seed));
      }
    }
  });

  it('parseArray sorts and says so; checkText explains problems', () => {
    expect(parseArray('5, 1, 3')).toEqual({ ok: true, values: [1, 3, 5], wasSorted: false });
    expect(parseArray('1 2 2 9')).toMatchObject({ ok: true, wasSorted: true });
    expect(parseArray('1, x').ok).toBe(false);
    expect(checkText('abc', '')).toMatch(/pattern/);
    expect(checkText('', 'a')).toMatch(/empty/);
    expect(checkText('a'.repeat(6000), 'a')).toMatch(/limit/);
    expect(checkText('abc', 'b')).toBeNull();
  });

  it('runs reject the wrong kind of input and unsorted arrays', () => {
    expect(() => traceSearch(getSearchAlgorithm('kmp'), { kind: 'array', values: [1], target: 1 })).toThrow(/text/);
    expect(() => traceSearch(getSearchAlgorithm('binary'), { kind: 'array', values: [3, 1], target: 1 })).toThrow(/sorted/);
  });
});

describe('timeline and summaries', () => {
  it('random access matches sequential replay on a long run', () => {
    const input: TextInput = { kind: 'text', ...generateText('worst-naive', 400, 0) };
    for (const id of ['naive', 'kmp', 'horspool', 'rabin-karp']) {
      const { T, specs } = replayText(id, input);
      expect(T.length).toBeGreaterThan(300);
      const tl = new EventTimeline(T, buildEventCheckpoints(initialState(specs), T, SEARCH_COUNTERS, 3000), SEARCH_COUNTERS);
      const seq = initialState(specs), want = new Set([0, 1, 123, Math.floor(T.length / 2), T.length]);
      for (let k = 0; k <= T.length; k++) {
        if (want.has(k)) tl.frameAt(k).state.forEach((arr, i) => expect(Array.from(arr), `${id} @${k}`).toEqual(Array.from(seq[i])));
        if (k < T.length) T.apply(seq, k);
      }
    }
  });

  it('summaries mention the counts', () => {
    const a: ArrayInput = { kind: 'array', values: generateArray('random', 1000, 1), target: 5 };
    expect(summarizeSearch(getSearchAlgorithm('binary'), a, countSearch(getSearchAlgorithm('binary'), a).counters).join(' ')).toMatch(/10/);
    const t: TextInput = { kind: 'text', ...generateText('worst-naive', 100, 1) };
    const c = countSearch(getSearchAlgorithm('naive'), t).counters;
    expect(c[C_MATCHES]).toBe(0);
    expect(summarizeSearch(getSearchAlgorithm('naive'), t, c).join(' ')).toMatch((93 * 8).toLocaleString());
  });
});
