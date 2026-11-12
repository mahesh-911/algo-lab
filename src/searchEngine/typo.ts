/** Spelling correction: the indexed word with the smallest edit distance, preferring common words on ties. */

export function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] : 1 + Math.min(prev[j - 1], prev[j], cur[j - 1]);
    prev = cur;
  }
  return prev[b.length];
}

/** How many typos to forgive: none for very short words, one for short ones, two for longer ones. */
export const allowedTypos = (word: string) => (word.length <= 2 ? 0 : word.length <= 4 ? 1 : 2);

export interface Candidate { term: string; distance: number; df: number }
export interface Correction {
  word: string;
  allowed: number;
  candidates: Candidate[];  // within the allowed distance, best first
  best: Candidate | null;
  computed: number;         // distances actually computed
  skipped: number;          // skipped because the lengths differ too much to be close enough
}

/** `vocab` maps each indexed term to its document frequency. */
export function correct(word: string, vocab: ReadonlyMap<string, number>): Correction {
  const allowed = allowedTypos(word);
  const candidates: Candidate[] = [];
  let computed = 0, skipped = 0;
  for (const [term, df] of vocab) {
    // |len(a) − len(b)| is a lower bound on the edit distance, so these can't be close enough.
    if (Math.abs(term.length - word.length) > allowed) { skipped++; continue; }
    computed++;
    const distance = editDistance(word, term);
    if (distance <= allowed) candidates.push({ term, distance, df });
  }
  candidates.sort((a, b) => a.distance - b.distance || b.df - a.df || (a.term < b.term ? -1 : 1));
  return { word, allowed, candidates, best: candidates[0] ?? null, computed, skipped };
}
