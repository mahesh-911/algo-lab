import type { Doc } from './corpus';
import { tokenize, type Token } from './text';

/** One document in a posting list: how often the term occurs there, and where (token positions). */
export interface Posting { doc: number; tf: number; positions: number[] }

export interface InvertedIndex {
  /** term → postings, sorted by document id (so lists can be merged with two pointers) */
  postings: Map<string, Posting[]>;
  docLength: number[];      // indexed terms per document (stop words excluded)
  avgLength: number;
  docCount: number;
  tokens: Token[][];        // per document, from "title. body"
  surface: Map<string, number>; // original word forms (for autocomplete) → occurrences
}

export const docText = (d: Doc) => `${d.title}. ${d.body}`;

/** One step of building the index: one word read from one document. */
export interface IndexStep { doc: number; pos: number; token: Token; kind: 'stop' | 'new-term' | 'new-posting' | 'repeat' }

/** Builds the index, logging each word's effect so the build can be replayed step by step. */
export function buildIndex(docs: readonly Doc[], log?: IndexStep[]): InvertedIndex {
  const postings = new Map<string, Posting[]>(), surface = new Map<string, number>();
  const docLength: number[] = [], tokens: Token[][] = [];
  for (const d of docs) {
    const toks = tokenize(docText(d));
    tokens.push(toks);
    let len = 0;
    toks.forEach((token, pos) => {
      if (!token.term) { log?.push({ doc: d.id, pos, token, kind: 'stop' }); return; }
      len++;
      surface.set(token.raw, (surface.get(token.raw) ?? 0) + 1);
      let list = postings.get(token.term);
      let kind: IndexStep['kind'] = 'repeat';
      if (!list) { list = []; postings.set(token.term, list); kind = 'new-term'; }
      let last = list[list.length - 1];
      if (!last || last.doc !== d.id) { last = { doc: d.id, tf: 0, positions: [] }; list.push(last); if (kind === 'repeat') kind = 'new-posting'; }
      last.tf++;
      last.positions.push(pos);
      log?.push({ doc: d.id, pos, token, kind });
    });
    docLength.push(len);
  }
  const avgLength = docLength.reduce((s, x) => s + x, 0) / Math.max(1, docs.length);
  return { postings, docLength, avgLength, docCount: docs.length, tokens, surface };
}

/** The index as it was after the first `k` steps of the log (for stepping through the build). */
export function indexAfter(log: readonly IndexStep[], k: number): Map<string, Posting[]> {
  const postings = new Map<string, Posting[]>();
  for (let s = 0; s < k && s < log.length; s++) {
    const { doc, pos, token } = log[s];
    if (!token.term) continue;
    let list = postings.get(token.term);
    if (!list) { list = []; postings.set(token.term, list); }
    let last = list[list.length - 1];
    if (!last || last.doc !== doc) { last = { doc, tf: 0, positions: [] }; list.push(last); }
    last.tf++;
    last.positions.push(pos);
  }
  return postings;
}
