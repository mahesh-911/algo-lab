import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { DEFAULT_BM25, idf, rankBM25, scoreDoc } from '../src/searchEngine/bm25';
import { DEFAULT_CORPUS_SOURCE, parseCorpus, serializeCorpus, type Corpus } from '../src/searchEngine/corpus';
import { buildIndex, indexAfter, type IndexStep } from '../src/searchEngine/index';
import { intersectAll, intersectTwo, unionAll } from '../src/searchEngine/intersect';
import { pageRank } from '../src/searchEngine/pagerank';
import { buildEngine, search } from '../src/searchEngine/search';
import { queryTerms, stem, tokenize } from '../src/searchEngine/text';
import { Trie } from '../src/searchEngine/trie';
import { allowedTypos, correct, editDistance } from '../src/searchEngine/typo';

const corpusOf = (src: string): Corpus => { const r = parseCorpus(src); if (!r.ok) throw new Error(r.error); return r.corpus; };
const DEFAULT = corpusOf(DEFAULT_CORPUS_SOURCE);
const ENGINE = buildEngine(DEFAULT);

describe('corpus', () => {
  it('the built-in pages parse cleanly, link only to real pages, and round-trip', () => {
    expect(DEFAULT.warnings).toEqual([]);
    expect(DEFAULT.docs.length).toBeGreaterThanOrEqual(12);
    for (const d of DEFAULT.docs) { expect(d.body.length).toBeGreaterThan(50); expect(d.links.length).toBeGreaterThan(0); }
    expect(corpusOf(serializeCorpus(DEFAULT.docs)).docs).toEqual(DEFAULT.docs);
  });

  it('explains mistakes and warns about broken links', () => {
    expect(parseCorpus('just text')).toMatchObject({ ok: false, error: expect.stringMatching(/title line/) });
    expect(parseCorpus('## A\nx\n## a\ny')).toMatchObject({ ok: false, error: expect.stringMatching(/Two pages/) });
    expect(parseCorpus('')).toMatchObject({ ok: false });
    const r = parseCorpus('## A\nlinks: B, Nowhere, A\ntext\n## B\nLinks: a\nmore');
    expect(r).toMatchObject({ ok: true });
    if (!r.ok) return;
    expect(r.corpus.docs.map((d) => d.links)).toEqual([[1], [0]]);
    expect(r.corpus.warnings.join(' ')).toMatch(/Nowhere/);
    expect(r.corpus.warnings.join(' ')).toMatch(/itself/);
  });
});

describe('text processing', () => {
  it('stems so that related forms meet, without mangling short or vowel-less words', () => {
    const same = [['page', 'pages'], ['sort', 'sorted', 'sorting', 'sorts'], ['merge', 'merging', 'merges'], ['query', 'queries'], ['rank', 'ranking', 'rankings', 'ranked'], ['search', 'searches', 'searching']];
    for (const group of same) expect(new Set(group.map(stem)).size, group.join()).toBe(1);
    for (const w of ['string', 'speed', 'class', 'status', 'analysis', 'run', 'bm25']) expect(stem(w).length).toBeGreaterThanOrEqual(Math.min(w.length, 3));
    expect(stem('string')).toBe('string');
  });

  it('tokenizes with positions, marks stop words, and dedupes query terms', () => {
    const t = tokenize("Dijkstra's algorithm, and the BM25 score!");
    expect(t.map((x) => x.raw)).toEqual(['dijkstra', 'algorithm', 'and', 'the', 'bm25', 'score']);
    expect(t.filter((x) => x.term === null).map((x) => x.raw)).toEqual(['and', 'the']);
    expect("Dijkstra's algorithm, and the BM25 score!".slice(t[1].start, t[1].end)).toBe('algorithm');
    expect(queryTerms('Sorting the sorted SORT')).toEqual([{ raw: 'sorting', term: 'sort' }]);
  });
});

describe('inverted index', () => {
  it('posting lists match a brute-force count, sorted by document, with positions pointing at the term', () => {
    const idx = ENGINE.index;
    for (const [term, list] of idx.postings) {
      for (let i = 1; i < list.length; i++) expect(list[i - 1].doc).toBeLessThan(list[i].doc);
      for (const p of list) {
        expect(p.tf).toBe(idx.tokens[p.doc].filter((t) => t.term === term).length);
        expect(p.positions).toHaveLength(p.tf);
        for (const pos of p.positions) expect(idx.tokens[p.doc][pos].term).toBe(term);
      }
    }
    // every non-stop token is indexed
    idx.tokens.forEach((toks, d) => {
      expect(idx.docLength[d]).toBe(toks.filter((t) => t.term).length);
      for (const t of toks) if (t.term) expect(idx.postings.get(t.term)!.some((p) => p.doc === d)).toBe(true);
    });
  });

  it('replaying the build log reproduces the index at the end, and only grows along the way', () => {
    const log: IndexStep[] = [];
    const idx = buildIndex(DEFAULT.docs, log);
    expect(log.length).toBe(idx.tokens.reduce((s, t) => s + t.length, 0));
    expect(indexAfter(log, log.length)).toEqual(idx.postings);
    let terms = 0;
    for (const k of [0, 10, 100, 300, log.length]) { const n = indexAfter(log, k).size; expect(n).toBeGreaterThanOrEqual(terms); terms = n; }
    expect(log.filter((s) => s.kind === 'new-term').length).toBe(idx.postings.size);
  });
});

describe('posting-list intersection', () => {
  const sortedSet = fc.uniqueArray(fc.integer({ min: 0, max: 60 }), { maxLength: 30 }).map((a) => a.sort((x, y) => x - y));
  it('equals set intersection, merges shortest lists first, and costs at most the lists’ total length', () => {
    fc.assert(fc.property(fc.array(sortedSet, { minLength: 1, maxLength: 5 }), (lists) => {
      const r = intersectAll(lists);
      const want = lists[0].filter((x) => lists.every((l) => l.includes(x)));
      expect(r.result).toEqual(want);
      for (let i = 1; i < r.order.length; i++) expect(lists[r.order[i - 1]].length).toBeLessThanOrEqual(lists[r.order[i]].length);
      expect(r.comparisons).toBeLessThanOrEqual(lists.reduce((s, l) => s + l.length, 0));
      expect(unionAll(lists)).toEqual([...new Set(lists.flat())].sort((a, b) => a - b));
    }), { numRuns: 300 });
  });
  it('two pointers: every step advances the smaller side, or both on a match', () => {
    const steps: Parameters<typeof intersectTwo>[3] = [];
    expect(intersectTwo([1, 3, 5, 9], [2, 3, 9, 11], 0, steps)).toEqual([3, 9]);
    expect(steps!.map((s) => s.action)).toEqual(['advance-a', 'advance-b', 'match', 'advance-a', 'match']);
  });
});

describe('BM25', () => {
  const mini = buildIndex(corpusOf('## A\nlinks: B\ncat cat cat dog\n## B\ncat dog dog fish bird bird bird bird bird bird\n## C\nfish').docs);
  it('rare terms weigh more; repeated terms help with diminishing returns', () => {
    expect(idf(1, 100)).toBeGreaterThan(idf(10, 100));
    expect(idf(100, 100)).toBeGreaterThan(0);
    const tfScore = (tf: number) => { const len = 10, p = DEFAULT_BM25, norm = 1 - p.b + p.b; return (tf * (p.k1 + 1)) / (tf + p.k1 * norm) * (len / len); };
    expect(tfScore(2) - tfScore(1)).toBeGreaterThan(tfScore(3) - tfScore(2));
    expect(tfScore(1000)).toBeLessThan(DEFAULT_BM25.k1 + 1);
  });

  it('matches the formula by hand, and b = 0 ignores length', () => {
    const s = scoreDoc(mini, 0, ['cat']);
    const avg = mini.avgLength, len = mini.docLength[0], { k1, b } = DEFAULT_BM25;
    const want = Math.log(1 + (3 - 2 + 0.5) / (2 + 0.5)) * (3 * (k1 + 1)) / (3 + k1 * (1 - b + b * len / avg));
    expect(s.total).toBeCloseTo(want, 12);
    // "dog" once in short A vs twice in long B: B wins on tf, but length normalisation narrows the gap
    const withLen = rankBM25(mini, [0, 1], ['dog']), noLen = rankBM25(mini, [0, 1], ['dog'], { k1, b: 0 });
    const gap = (r: typeof withLen) => r.find((x) => x.doc === 1)!.total - r.find((x) => x.doc === 0)!.total;
    expect(gap(noLen)).toBeGreaterThan(gap(withLen));
    expect(scoreDoc(mini, 0, ['dog'], { k1: 0, b: 0.75 }).total).toBeCloseTo(scoreDoc(mini, 1, ['dog'], { k1: 0, b: 0.75 }).total, 12);
  });
});

describe('PageRank', () => {
  const linksArb = fc.integer({ min: 1, max: 10 }).chain((n) => fc.array(fc.uniqueArray(fc.integer({ min: 0, max: n - 1 }), { maxLength: n }), { minLength: n, maxLength: n })
    .map((ls) => ls.map((l, u) => l.filter((v) => v !== u))));
  it('ranks always sum to 1, never go negative, and converge', () => {
    fc.assert(fc.property(linksArb, fc.double({ min: 0, max: 0.95, noNaN: true }), (links, d) => {
      const r = pageRank(links, d);
      for (const it of r.iterations) {
        expect(it.reduce((s, x) => s + x, 0)).toBeCloseTo(1, 9);
        for (const x of it) expect(x).toBeGreaterThanOrEqual(0);
      }
      expect(r.converged).toBe(true);
    }), { numRuns: 200 });
  });

  it('a cycle is uniform; a page everyone links to wins; damping 0 is uniform', () => {
    const cyc = pageRank([[1], [2], [0]]);
    for (const x of cyc.iterations.at(-1)!) expect(x).toBeCloseTo(1 / 3, 6);
    const star = pageRank([[3], [3], [3], [0]]).iterations.at(-1)!;
    expect(star[3]).toBeGreaterThan(star[0]);
    expect(star[0]).toBeGreaterThan(star[1]);
    for (const x of pageRank([[1], [2], []], 0).iterations.at(-1)!) expect(x).toBeCloseTo(1 / 3, 9);
  });

  it('on the built-in pages, the hub pages rank highest', () => {
    const top = [...ENGINE.ranks].map((r, i) => [r, i] as const).sort((a, b) => b[0] - a[0]).slice(0, 4).map(([, i]) => DEFAULT.docs[i].title);
    expect(top).toContain('Search engine');
  });
});

describe('trie autocomplete', () => {
  const words = ['search', 'sea', 'seat', 'set', 'sort', 'sorted', 'stable', 'stack'];
  const counts = new Map(words.map((w, i) => [w, (i * 7) % 5 + 1]));
  const trie = new Trie(counts);
  it('completions equal a brute-force filter, most frequent first', () => {
    for (const prefix of ['', 's', 'se', 'sea', 'sor', 'st', 'x', 'searching']) {
      const want = words.filter((w) => w.startsWith(prefix)).sort((a, b) => counts.get(b)! - counts.get(a)! || (a < b ? -1 : 1)).slice(0, 3);
      expect(trie.complete(prefix, 3).results.map((r) => r.word), prefix).toEqual(want);
    }
  });
  it('walks one node per character and shares prefixes', () => {
    expect(trie.walk('sea').path).toHaveLength(4);
    expect(trie.walk('sx').node).toBe(-1);
    expect(trie.size).toBeLessThan(words.join('').length + 1);
    expect(trie.complete('so', 10).visited).toBe(5); // o, r, t, e, d
  });
  it('the engine’s trie holds every indexed word form', () => {
    for (const w of ENGINE.index.surface.keys()) expect(ENGINE.trie.walk(w).node).toBeGreaterThan(0);
  });
});

describe('typo tolerance', () => {
  const ref = (a: string, b: string): number => {
    const memo = new Map<string, number>();
    const go = (i: number, j: number): number => {
      if (i === 0) return j; if (j === 0) return i;
      const k = `${i},${j}`;
      if (!memo.has(k)) memo.set(k, Math.min(go(i - 1, j) + 1, go(i, j - 1) + 1, go(i - 1, j - 1) + (a[i - 1] === b[j - 1] ? 0 : 1)));
      return memo.get(k)!;
    };
    return go(a.length, b.length);
  };
  it('edit distance matches a recursive reference', () => {
    fc.assert(fc.property(fc.stringMatching(/^[abc]{0,8}$/), fc.stringMatching(/^[abc]{0,8}$/), (a, b) => { expect(editDistance(a, b)).toBe(ref(a, b)); }), { numRuns: 500 });
  });
  it('length pruning never loses a candidate, and skips most of the vocabulary', () => {
    for (const w of ['serch', 'engne', 'grph', 'dikstra', 'pagerank', 'zz', 'binarysearch']) {
      const c = correct(w, ENGINE.vocab);
      const brute = [...ENGINE.vocab.keys()].filter((t) => editDistance(w, t) <= allowedTypos(w)).sort();
      expect(c.candidates.map((x) => x.term).sort(), w).toEqual(brute);
      expect(c.computed + c.skipped).toBe(ENGINE.vocab.size);
    }
    expect(correct('serch', ENGINE.vocab).skipped).toBeGreaterThan(0);
    expect(correct('binarysearch', ENGINE.vocab).skipped).toBeGreaterThan(ENGINE.vocab.size / 2);
  });
  it('fixes common typos', () => {
    expect(correct('serch', ENGINE.vocab).best?.term).toBe('search');
    expect(correct(stem('dikstras'), ENGINE.vocab).best?.term).toBe('dijkstra');
    expect(correct('zz', ENGINE.vocab).best).toBeNull();
  });
});

describe('the whole pipeline', () => {
  it('every hit contains every term in "all" mode, falls back to "any", and fixes typos', () => {
    const r = search(ENGINE, 'shortest path graph');
    expect(r.mode).toBe('all');
    expect(r.hits.length).toBeGreaterThan(0);
    for (const h of r.hits) for (const t of r.terms) expect(ENGINE.index.postings.get(t)!.some((p) => p.doc === h.doc)).toBe(true);
    const typo = search(ENGINE, 'serch engne ranking');
    expect(typo.words.filter((w) => w.correction).map((w) => w.used)).toEqual(['search', 'engin']);
    expect(typo.hits[0].title).toBe('PageRank');
    const any = search(ENGINE, 'pivot dijkstra');
    expect(any.mode).toBe('any');
    expect(any.hits.map((h) => h.title).sort()).toEqual(["Dijkstra's algorithm", 'Quick sort']);
    expect(search(ENGINE, 'the of and').mode).toBe('none');
  });

  it('scores are sorted; weight 0 orders by BM25 and weight 1 by PageRank', () => {
    const q = 'search';
    const bm = search(ENGINE, q, { pagerankWeight: 0 }).hits, pr = search(ENGINE, q, { pagerankWeight: 1 }).hits;
    for (let i = 1; i < bm.length; i++) expect(bm[i - 1].bm25.total).toBeGreaterThanOrEqual(bm[i].bm25.total);
    for (let i = 1; i < pr.length; i++) expect(pr[i - 1].pagerank).toBeGreaterThanOrEqual(pr[i].pagerank);
  });

  it('snippets mark exactly the query terms', () => {
    for (const h of search(ENGINE, 'sorted array').hits) {
      const marked = h.snippet.parts.filter((p) => p.hit).map((p) => stem(p.text.toLowerCase()));
      expect(marked.length).toBeGreaterThan(0);
      for (const m of marked) expect(['sort', 'array']).toContain(m);
    }
  });
});

describe('showing terms to people', () => {
  it('every term has a readable word that stems back to it', () => {
    for (const term of ENGINE.index.postings.keys()) expect(stem(ENGINE.display.get(term)!)).toBe(term);
    expect(ENGINE.display.get('engin')).toBe('engine');
  });
});
