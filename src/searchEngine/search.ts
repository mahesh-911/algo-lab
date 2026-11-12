import { DEFAULT_BM25, rankBM25, type BM25Params, type DocScore } from './bm25';
import type { Corpus } from './corpus';
import { buildIndex, docText, type InvertedIndex } from './index';
import { intersectAll, unionAll, type IntersectResult } from './intersect';
import { pageRank, type PageRankResult } from './pagerank';
import { queryTerms } from './text';
import { Trie } from './trie';
import { correct, type Correction } from './typo';

/** Everything derived from the documents once, reused by every query. */
export interface Engine {
  corpus: Corpus;
  index: InvertedIndex;
  vocab: Map<string, number>;   // term → document frequency
  pagerank: PageRankResult;
  ranks: Float64Array;          // final PageRank
  trie: Trie;                   // over the original word forms, weighted by occurrences
  /** term → its most common original word, for showing stems to people ("engin" → "engine") */
  display: Map<string, string>;
}

export const shown = (e: Engine, term: string) => e.display.get(term) ?? term;

export function buildEngine(corpus: Corpus, damping = 0.85): Engine {
  const index = buildIndex(corpus.docs);
  const vocab = new Map([...index.postings].map(([t, list]) => [t, list.length]));
  const pr = pageRank(corpus.docs.map((d) => d.links), damping);
  const trie = new Trie([...index.surface].sort((a, b) => (a[0] < b[0] ? -1 : 1)));
  const forms = new Map<string, Map<string, number>>();
  for (const toks of index.tokens) for (const t of toks) {
    if (!t.term) continue;
    const m = forms.get(t.term) ?? new Map<string, number>();
    m.set(t.raw, (m.get(t.raw) ?? 0) + 1);
    forms.set(t.term, m);
  }
  const display = new Map([...forms].map(([term, m]) => [term, [...m].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length || (a[0] < b[0] ? -1 : 1))[0][0]]));
  return { corpus, index, vocab, pagerank: pr, ranks: pr.iterations[pr.iterations.length - 1], trie, display };
}

export interface QueryWord { raw: string; term: string; used: string | null; correction: Correction | null }
export interface SearchOptions { bm25?: BM25Params; pagerankWeight?: number; limit?: number }
export interface Snippet { parts: { text: string; hit: boolean }[] }
export interface Hit { doc: number; title: string; bm25: DocScore; pagerank: number; score: number; snippet: Snippet }
export interface SearchResult {
  words: QueryWord[];
  terms: string[];               // terms actually searched (after corrections)
  lists: number[][];             // posting-list doc ids per term
  intersection: IntersectResult;
  mode: 'all' | 'any' | 'none';  // all words matched, fell back to any word, or nothing
  hits: Hit[];
}

/**
 * The whole pipeline: words → terms → typo fixes → posting lists → intersection (or any-word fallback)
 * → BM25 → blended with PageRank → snippets. Score = (1 − w)·BM25/max + w·PageRank/max over the matches.
 */
export function search(engine: Engine, query: string, opts: SearchOptions = {}): SearchResult {
  const { index, vocab } = engine;
  const w = opts.pagerankWeight ?? 0.2;
  const words: QueryWord[] = queryTerms(query).map(({ raw, term }) => {
    if (vocab.has(term)) return { raw, term, used: term, correction: null };
    const c = correct(term, vocab);
    return { raw, term, used: c.best?.term ?? null, correction: c };
  });
  const terms = [...new Set(words.map((x) => x.used).filter((t): t is string => t !== null))];
  const lists = terms.map((t) => (index.postings.get(t) ?? []).map((p) => p.doc));
  const intersection = intersectAll(lists);
  let docs = intersection.result, mode: SearchResult['mode'] = 'all';
  if (!terms.length) mode = 'none';
  else if (!docs.length) { docs = unionAll(lists); mode = docs.length ? 'any' : 'none'; }
  const scored = rankBM25(index, docs, terms, opts.bm25 ?? DEFAULT_BM25);
  const maxBm = Math.max(1e-12, ...scored.map((s) => s.total));
  const maxPr = Math.max(1e-12, ...docs.map((d) => engine.ranks[d]));
  const hits = scored.map((s) => ({
    doc: s.doc,
    title: engine.corpus.docs[s.doc].title,
    bm25: s,
    pagerank: engine.ranks[s.doc],
    score: (1 - w) * (s.total / maxBm) + w * (engine.ranks[s.doc] / maxPr),
    snippet: snippet(engine, s.doc, new Set(terms)),
  })).sort((a, b) => b.score - a.score || a.doc - b.doc);
  return { words, terms, lists, intersection, mode, hits: hits.slice(0, opts.limit ?? hits.length) };
}

/** About `width` characters of the body around the first query term, with every term marked. */
export function snippet(engine: Engine, doc: number, terms: ReadonlySet<string>, width = 160): Snippet {
  const text = docText(engine.corpus.docs[doc]);
  const toks = engine.index.tokens[doc];
  const bodyStart = engine.corpus.docs[doc].title.length + 2;
  const first = toks.find((t) => t.term && terms.has(t.term) && t.start >= bodyStart) ?? toks.find((t) => t.start >= bodyStart);
  let from = bodyStart;
  if (first && first.start - bodyStart > width / 3) {
    from = text.lastIndexOf(' ', first.start - Math.floor(width / 3)) + 1;
    if (from <= bodyStart) from = bodyStart;
  }
  let to = Math.min(text.length, from + width);
  if (to < text.length) { const sp = text.lastIndexOf(' ', to); if (sp > from) to = sp; }
  const parts: Snippet['parts'] = [];
  if (from > bodyStart) parts.push({ text: '…', hit: false });
  let at = from;
  for (const t of toks) {
    if (t.start < from || t.end > to || !t.term || !terms.has(t.term)) continue;
    if (t.start > at) parts.push({ text: text.slice(at, t.start), hit: false });
    parts.push({ text: text.slice(t.start, t.end), hit: true });
    at = t.end;
  }
  if (at < to) parts.push({ text: text.slice(at, to), hit: false });
  if (to < text.length) parts.push({ text: '…', hit: false });
  return { parts };
}
