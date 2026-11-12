import type { InvertedIndex } from './index';

export interface BM25Params { k1: number; b: number }
export const DEFAULT_BM25: BM25Params = { k1: 1.2, b: 0.75 };

/** Rare terms weigh more. The "+ 1" keeps it positive even for terms in more than half the documents. */
export function idf(docFreq: number, docCount: number): number {
  return Math.log(1 + (docCount - docFreq + 0.5) / (docFreq + 0.5));
}

export interface TermScore { term: string; tf: number; df: number; idf: number; lengthNorm: number; tfPart: number; score: number }
export interface DocScore { doc: number; length: number; terms: TermScore[]; total: number }

/**
 * BM25 score of one document: Σ idf · tf·(k1 + 1) / (tf + k1·(1 − b + b·len/avg)).
 * tf saturates (the tenth occurrence adds far less than the first) and long documents are discounted.
 */
export function scoreDoc(index: InvertedIndex, doc: number, terms: readonly string[], p: BM25Params = DEFAULT_BM25): DocScore {
  const length = index.docLength[doc];
  const lengthNorm = 1 - p.b + p.b * (length / Math.max(1e-9, index.avgLength));
  const parts = terms.map((term) => {
    const list = index.postings.get(term) ?? [];
    const tf = list.find((x) => x.doc === doc)?.tf ?? 0;
    const w = idf(list.length, index.docCount);
    const tfPart = tf === 0 ? 0 : (tf * (p.k1 + 1)) / (tf + p.k1 * lengthNorm);
    return { term, tf, df: list.length, idf: w, lengthNorm, tfPart, score: w * tfPart };
  });
  return { doc, length, terms: parts, total: parts.reduce((s, x) => s + x.score, 0) };
}

export function rankBM25(index: InvertedIndex, docs: readonly number[], terms: readonly string[], p: BM25Params = DEFAULT_BM25): DocScore[] {
  return docs.map((d) => scoreDoc(index, d, terms, p)).sort((a, b) => b.total - a.total || a.doc - b.doc);
}
