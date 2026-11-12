/** Turning text into index terms: lowercase, split on anything that isn't a letter or digit, drop stop words, strip plurals. */

export const STOP_WORDS = new Set((
  'a an and are as at be but by can do does each for from has have how if in into is it its many more most no not of on or '
  + 'such than that the their them then there these they this to too was were when where which while who will with without you your so just only also'
).split(' '));

export interface Token { raw: string; term: string | null; start: number; end: number }

const VOWEL = /[aeiouy]/;

/**
 * Light stemming, so "pages"/"page" and "sorted"/"sorting"/"sort" meet in the index. Plurals first, then
 * -ing/-ed (only when a vowel is left, so "string" and "speed" survive), then a final silent e. It doesn't need to produce real words:
 * documents and queries go through the same rules, so the same forms always meet.
 */
export function stem(word: string): string {
  if (word.length <= 3 || /[0-9]/.test(word)) return word;
  let w = word;
  if (w.endsWith('ies') && w.length > 4) w = `${w.slice(0, -3)}y`;
  else if (/(sses|xes|ches|shes)$/.test(w)) w = w.slice(0, -2);
  else if (w.endsWith('s') && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
  for (const suffix of ['ing', 'ed']) {
    if (!w.endsWith(suffix) || w.length - suffix.length < 3 || (suffix === 'ed' && w.endsWith('eed'))) continue;
    let base = w.slice(0, -suffix.length);
    if (!VOWEL.test(base)) continue;
    if (/([^aeiouylsz])\1$/.test(base)) base = base.slice(0, -1); // running → run, mapped → map
    w = base;
    break;
  }
  if (w.length >= 4 && w.endsWith('e') && !w.endsWith('ee')) w = w.slice(0, -1); // merge, merging → merg
  return w;
}

/** Every word with its place in the text; `term` is null for stop words. */
export function tokenize(text: string): Token[] {
  const out: Token[] = [];
  const re = /[a-z0-9]+(?:'[a-z]+)?/gi;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const raw = m[0].toLowerCase().replace(/'s$/, '').replace(/'/g, '');
    out.push({ raw, term: STOP_WORDS.has(raw) ? null : stem(raw), start: m.index, end: m.index + m[0].length });
  }
  return out;
}

/** Query words → index terms (stop words dropped, duplicates removed, order kept). */
export function queryTerms(query: string): { raw: string; term: string }[] {
  const seen = new Set<string>(), out: { raw: string; term: string }[] = [];
  for (const t of tokenize(query)) if (t.term && !seen.has(t.term)) { seen.add(t.term); out.push({ raw: t.raw, term: t.term }); }
  return out;
}
