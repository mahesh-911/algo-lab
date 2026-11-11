import { RK_BASE, RK_MOD } from '../../core/search/types';
import type { TextSearch } from '../searchTypes';

export const naiveSearch: TextSearch = {
  id: 'naive', name: 'Naive string search', kind: 'text', cost: 'O(n · m) worst',
  preprocessing: 'none',
  purpose: 'Tries every alignment and compares left to right until a mismatch. Simple, and fine for short patterns in ordinary text.',
  run(ctx) {
    const { n, m } = ctx;
    for (let s = 0; s + m <= n; s++) {
      ctx.align(s);
      let j = 0;
      while (j < m && ctx.compare(s + j, j)) j++;
      if (j === m) ctx.found(s);
    }
    ctx.done();
  },
};

/** KMP prefix table: fail[i] = length of the longest proper prefix of pattern[0..i] that is also a suffix of it. */
export function prefixTable(pattern: string): number[] {
  const fail = new Array<number>(pattern.length).fill(0);
  for (let i = 1, k = 0; i < pattern.length; i++) {
    while (k > 0 && pattern[i] !== pattern[k]) k = fail[k - 1];
    if (pattern[i] === pattern[k]) k++;
    fail[i] = k;
  }
  return fail;
}

export const kmpSearch: TextSearch = {
  id: 'kmp', name: 'Knuth–Morris–Pratt', kind: 'text', cost: 'O(n + m)',
  preprocessing: 'prefix table, O(m)',
  purpose: 'After a mismatch, the prefix table says how much of the pattern still matches, so the text is never read backwards.',
  run(ctx) {
    const { n, m } = ctx;
    if (m > n) { ctx.done(); return; }
    // Prefix table, built by matching the pattern against itself.
    const fail = new Array<number>(m).fill(0);
    ctx.preSet(0, 0);
    for (let i = 1, k = 0; i < m; i++) {
      for (;;) {
        if (ctx.preCompare(i, k)) { k++; break; }
        if (k === 0) break;
        k = fail[k - 1];
      }
      fail[i] = k;
      ctx.preSet(i, k);
    }
    ctx.preDone();
    // Search: j characters of the pattern currently match, ending just before text[i].
    let j = 0;
    ctx.align(0);
    for (let i = 0; i < n; i++) {
      if (i - j + m > n) break; // the rest of the text is shorter than the pattern
      let eq = ctx.compare(i, j);
      while (!eq && j > 0) {
        j = fail[j - 1];
        if (i - j + m > n) { ctx.done(); return; } // the next alignment would run off the end
        ctx.align(i - j, j);
        eq = ctx.compare(i, j);
      }
      if (eq) {
        j++;
        if (j === m) {
          ctx.found(i - m + 1);
          j = fail[m - 1];
          if (i + 1 - j + m <= n) ctx.align(i + 1 - j, j);
        }
      } else if (i + 1 + m <= n) {
        ctx.align(i + 1);
      }
    }
    ctx.done();
  },
};

/** Horspool's bad-character shift for the character under the pattern's last position. */
export function horspoolTable(pattern: string): Map<string, number> {
  const t = new Map<string, number>();
  for (let j = 0; j < pattern.length - 1; j++) t.set(pattern[j], pattern.length - 1 - j);
  return t;
}

export const horspoolSearch: TextSearch = {
  id: 'horspool', name: 'Boyer–Moore–Horspool', kind: 'text', cost: 'O(n · m) worst, often sublinear',
  preprocessing: 'bad-character shift table, O(m + alphabet)',
  purpose: 'Compares right to left, then jumps ahead by a shift chosen from the text character under the pattern’s last position. Long patterns can skip most of the text.',
  run(ctx) {
    const { n, m, text, pattern } = ctx;
    if (m > n) { ctx.done(); return; }
    const table = new Map<string, number>();
    for (let j = 0; j < m - 1; j++) { table.set(pattern[j], m - 1 - j); ctx.preSet(j, m - 1 - j); }
    ctx.preDone();
    let s = 0, decided = -1;
    while (s + m <= n) {
      ctx.align(s, 0, decided);
      let j = m - 1;
      while (j >= 0 && ctx.compare(s + j, j)) j--;
      if (j < 0) ctx.found(s);
      const c = text[s + m - 1];
      decided = c.charCodeAt(0);
      s += table.get(c) ?? m;
    }
    ctx.done();
  },
};

export const rabinKarpSearch: TextSearch = {
  id: 'rabin-karp', name: 'Rabin–Karp', kind: 'text', cost: 'O(n + m) expected, O(n · m) worst',
  preprocessing: `pattern hash, O(m) (base ${RK_BASE}, mod ${RK_MOD})`,
  purpose: 'Compares hashes first and only checks characters when they agree. A rolling hash updates in O(1) per step.',
  run(ctx) {
    const { n, m, text, pattern } = ctx;
    if (m > n) { ctx.done(); return; }
    const code = (s: string, i: number) => s.charCodeAt(i);
    let h = 1;
    for (let i = 0; i < m - 1; i++) h = (h * RK_BASE) % RK_MOD;
    let p = 0, t = 0;
    for (let i = 0; i < m; i++) { p = (p * RK_BASE + code(pattern, i)) % RK_MOD; ctx.hash(0, 0, i, p); }
    for (let i = 0; i < m; i++) { t = (t * RK_BASE + code(text, i)) % RK_MOD; ctx.hash(0, 1, i, t); }
    for (let s = 0; s + m <= n; s++) {
      ctx.align(s);
      if (t === p) {
        let j = 0;
        while (j < m && ctx.compare(s + j, j)) j++;
        if (j === m) ctx.found(s); else ctx.spurious(s);
      }
      if (s + m < n) {
        t = ((t - code(text, s) * h) % RK_MOD + RK_MOD) % RK_MOD;
        t = (t * RK_BASE + code(text, s + m)) % RK_MOD;
        ctx.hash(s + 1, 2, s + m, t);
      }
    }
    ctx.done();
  },
};
