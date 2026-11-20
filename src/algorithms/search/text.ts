import { RK_BASE, RK_MOD } from '../../core/search/types';
import { pseudo } from '../../pseudocode/pseudo';
import type { TextSearch } from '../searchTypes';

const naive = pseudo({
  align: 'for s ← 0 to n − m   // every alignment',
  cmp: '  j ← 0; while j < m and text[s + j] = pattern[j]: j ← j + 1',
  found: '  if j = m: report a match at s',
  done: 'done',
});

export const naiveSearch: TextSearch = {
  pseudocode: naive.code,
  id: 'naive', name: 'Naive string search', kind: 'text', cost: 'O(n · m) worst',
  preprocessing: 'none',
  purpose: 'Tries every alignment and compares left to right until a mismatch. Simple, and fine for short patterns in ordinary text.',
  run(ctx) {
    const { n, m } = ctx, { L } = naive;
    for (let s = 0; s + m <= n; s++) {
      ctx.line(L.align);
      ctx.align(s);
      let j = 0;
      ctx.line(L.cmp);
      while (j < m && ctx.compare(s + j, j)) j++;
      ctx.line(L.found);
      if (j === m) ctx.found(s);
    }
    ctx.line(L.done);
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

const kmp = pseudo({
  _pre: '// prefix table: fail[i] = longest proper prefix of pattern[0..i] that is also a suffix',
  preInit: 'fail[0] ← 0; k ← 0',
  _preLoop: 'for i ← 1 to m − 1',
  preCmp: '  while k > 0 and pattern[i] ≠ pattern[k]: k ← fail[k − 1]; if equal: k ← k + 1',
  preSet: '  fail[i] ← k',
  preDone: 'the table is ready',
  start: 'j ← 0   // pattern characters matched so far',
  _loop: 'for i ← 0 to n − 1',
  cmp: '  compare text[i] with pattern[j]',
  fallback: '  while they differ and j > 0: j ← fail[j − 1]   // slide; the first j still match',
  found: '  if equal: j ← j + 1; if j = m: report a match, j ← fail[m − 1]',
  advance: '  if they differ and j = 0: move on to text[i + 1]',
  done: 'done',
});

export const kmpSearch: TextSearch = {
  pseudocode: kmp.code,
  id: 'kmp', name: 'Knuth–Morris–Pratt', kind: 'text', cost: 'O(n + m)',
  preprocessing: 'prefix table, O(m)',
  purpose: 'After a mismatch, the prefix table says how much of the pattern still matches, so the text is never read backwards.',
  run(ctx) {
    const { n, m } = ctx, { L } = kmp;
    if (m > n) { ctx.line(L.done); ctx.done(); return; }
    // Prefix table, built by matching the pattern against itself.
    const fail = new Array<number>(m).fill(0);
    ctx.line(L.preInit);
    ctx.preSet(0, 0);
    for (let i = 1, k = 0; i < m; i++) {
      ctx.line(L.preCmp);
      for (;;) {
        if (ctx.preCompare(i, k)) { k++; break; }
        if (k === 0) break;
        k = fail[k - 1];
      }
      fail[i] = k;
      ctx.line(L.preSet);
      ctx.preSet(i, k);
    }
    ctx.line(L.preDone);
    ctx.preDone();
    // Search: j characters of the pattern currently match, ending just before text[i].
    let j = 0;
    ctx.line(L.start);
    ctx.align(0);
    for (let i = 0; i < n; i++) {
      if (i - j + m > n) break; // the rest of the text is shorter than the pattern
      ctx.line(L.cmp);
      let eq = ctx.compare(i, j);
      while (!eq && j > 0) {
        j = fail[j - 1];
        if (i - j + m > n) { ctx.line(L.done); ctx.done(); return; } // the next alignment would run off the end
        ctx.line(L.fallback);
        ctx.align(i - j, j);
        eq = ctx.compare(i, j);
      }
      if (eq) {
        j++;
        if (j === m) {
          ctx.line(L.found);
          ctx.found(i - m + 1);
          j = fail[m - 1];
          if (i + 1 - j + m <= n) ctx.align(i + 1 - j, j);
        }
      } else if (i + 1 + m <= n) {
        ctx.line(L.advance);
        ctx.align(i + 1);
      }
    }
    ctx.line(L.done);
    ctx.done();
  },
};

/** Horspool's bad-character shift for the character under the pattern's last position. */
export function horspoolTable(pattern: string): Map<string, number> {
  const t = new Map<string, number>();
  for (let j = 0; j < pattern.length - 1; j++) t.set(pattern[j], pattern.length - 1 - j);
  return t;
}

const horspool = pseudo({
  preSet: 'for j ← 0 to m − 2: shift[pattern[j]] ← m − 1 − j   // others: m',
  preDone: 'the shift table is ready',
  _loop: 's ← 0; while s ≤ n − m',
  align: '  put the pattern under text[s]',
  cmp: '  compare right to left: j ← m − 1; while j ≥ 0 and text[s + j] = pattern[j]: j ← j − 1',
  found: '  if j < 0: report a match at s',
  _shift: '  s ← s + shift[text[s + m − 1]]   // by the last character of the window',
  done: 'done',
});

export const horspoolSearch: TextSearch = {
  pseudocode: horspool.code,
  id: 'horspool', name: 'Boyer–Moore–Horspool', kind: 'text', cost: 'O(n · m) worst, often sublinear',
  preprocessing: 'bad-character shift table, O(m + alphabet)',
  purpose: 'Compares right to left, then jumps ahead by a shift chosen from the text character under the pattern’s last position. Long patterns can skip most of the text.',
  run(ctx) {
    const { n, m, text, pattern } = ctx, { L } = horspool;
    if (m > n) { ctx.line(L.done); ctx.done(); return; }
    const table = new Map<string, number>();
    ctx.line(L.preSet);
    for (let j = 0; j < m - 1; j++) { table.set(pattern[j], m - 1 - j); ctx.preSet(j, m - 1 - j); }
    ctx.line(L.preDone);
    ctx.preDone();
    let s = 0, decided = -1;
    while (s + m <= n) {
      ctx.line(L.align);
      ctx.align(s, 0, decided);
      let j = m - 1;
      ctx.line(L.cmp);
      while (j >= 0 && ctx.compare(s + j, j)) j--;
      ctx.line(L.found);
      if (j < 0) ctx.found(s);
      const c = text[s + m - 1];
      decided = c.charCodeAt(0);
      s += table.get(c) ?? m;
    }
    ctx.line(L.done);
    ctx.done();
  },
};

const rk = pseudo({
  pHash: 'p ← hash(pattern)   // the pattern read as a base-256 number, mod 101',
  wHash: 't ← hash(text[0..m))',
  align: 'for s ← 0 to n − m',
  cmp: '  if t = p: compare the characters one by one',
  found: '    all equal: report a match at s',
  spurious: '    a difference: a spurious hit (the hashes collided)',
  roll: '  t ← roll(t): drop text[s], add text[s + m]   // O(1)',
  done: 'done',
});

export const rabinKarpSearch: TextSearch = {
  pseudocode: rk.code,
  id: 'rabin-karp', name: 'Rabin–Karp', kind: 'text', cost: 'O(n + m) expected, O(n · m) worst',
  preprocessing: `pattern hash, O(m) (base ${RK_BASE}, mod ${RK_MOD})`,
  purpose: 'Compares hashes first and only checks characters when they agree. A rolling hash updates in O(1) per step.',
  run(ctx) {
    const { n, m, text, pattern } = ctx, { L } = rk;
    if (m > n) { ctx.line(L.done); ctx.done(); return; }
    const code = (s: string, i: number) => s.charCodeAt(i);
    let h = 1;
    for (let i = 0; i < m - 1; i++) h = (h * RK_BASE) % RK_MOD;
    let p = 0, t = 0;
    ctx.line(L.pHash);
    for (let i = 0; i < m; i++) { p = (p * RK_BASE + code(pattern, i)) % RK_MOD; ctx.hash(0, 0, i, p); }
    ctx.line(L.wHash);
    for (let i = 0; i < m; i++) { t = (t * RK_BASE + code(text, i)) % RK_MOD; ctx.hash(0, 1, i, t); }
    for (let s = 0; s + m <= n; s++) {
      ctx.line(L.align);
      ctx.align(s);
      if (t === p) {
        let j = 0;
        ctx.line(L.cmp);
        while (j < m && ctx.compare(s + j, j)) j++;
        if (j === m) { ctx.line(L.found); ctx.found(s); } else { ctx.line(L.spurious); ctx.spurious(s); }
      }
      if (s + m < n) {
        ctx.line(L.roll);
        t = ((t - code(text, s) * h) % RK_MOD + RK_MOD) % RK_MOD;
        t = (t * RK_BASE + code(text, s + m)) % RK_MOD;
        ctx.hash(s + 1, 2, s + m, t);
      }
    }
    ctx.line(L.done);
    ctx.done();
  },
};
