import { pseudo } from '../pseudocode/pseudo';
import type { IndexStep } from './index';
import type { MergeStep } from './intersect';

/** Pseudocode for the search engine's stepping views. Their steps are plain records, so the line follows from the step. */

const index = pseudo({
  _docs: 'for each page p (in page order)',
  _words: '  for each word w of p',
  stop: '    if w is a stop word: skip it',
  _term: '    t ← stem(lowercase(w))',
  newTerm: '    if t is new: start an empty posting list for t',
  newPosting: '    if p is not on t\'s list yet: append p   // the list stays sorted by page',
  count: '    count[t, p] += 1; remember the position',
});
export const INDEX_PSEUDOCODE = index.code;
export const indexLine = (s: IndexStep | undefined) => !s ? -1
  : s.kind === 'stop' ? index.L.stop : s.kind === 'new-term' ? index.L.newTerm : s.kind === 'new-posting' ? index.L.newPosting : index.L.count;

const intersect = pseudo({
  _sort: 'sort the posting lists by length, shortest first',
  _acc: 'result ← the shortest list',
  _next: 'for each next list B (stop early if result is empty)',
  _ptr: '  i ← 0; j ← 0; out ← []',
  _while: '  while i < |result| and j < |B|',
  match: '    if result[i] = B[j]: append it to out; i ← i + 1; j ← j + 1',
  advanceA: '    else if result[i] < B[j]: i ← i + 1   // result[i] can\'t be in B',
  advanceB: '    else: j ← j + 1',
  _set: '  result ← out',
});
export const INTERSECT_PSEUDOCODE = intersect.code;
export const intersectLine = (s: MergeStep | undefined) => !s ? -1
  : s.action === 'match' ? intersect.L.match : s.action === 'advance-a' ? intersect.L.advanceA : intersect.L.advanceB;

const pagerank = pseudo({
  _init: 'rank[p] ← 1/n for every page',
  _repeat: 'repeat',
  round: '  next[p] ← (1 − d)/n + d · Σ rank[u] / outlinks(u), over pages u linking to p',
  _dangling: '  (a page with no links shares its rank with every page)',
  _swap: '  change ← Σ |next − rank|; rank ← next',
  done: 'until change < 10⁻⁶   // converged',
});
export const PAGERANK_PSEUDOCODE = pagerank.code;
export const pagerankLine = (iteration: number, last: number, converged: boolean) =>
  iteration <= 0 ? -1 : iteration === last && converged ? pagerank.L.done : pagerank.L.round;
