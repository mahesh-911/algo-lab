/** Inputs. Array searches run on sorted numbers; text searches find every occurrence of a pattern. */
export interface ArrayInput { kind: 'array'; values: number[]; target: number }
export interface TextInput { kind: 'text'; text: string; pattern: string }
export type SearchInput = ArrayInput | TextInput;
export type SearchKind = SearchInput['kind'];

export const MAX_ARRAY = 20_000;
export const MAX_TEXT = 5_000;
export const MAX_PATTERN = 100;

// ---- Array state ----
export const AMARK = 0, AMETA = 1;
/** Meta: the live range is [lo, hi) (half-open), mid is the last probe, answer is −1 until known. */
export const AM_LO = 0, AM_HI = 1, AM_MID = 2, AM_ANSWER = 3, AM_DONE = 4, AM_FOUND = 5;
export const A_NONE = 0, A_OUT = 1, A_PROBED = 2, A_MID = 3, A_ANSWER = 4;

export const arraySpecs = (n: number) => [
  { name: 'mark', size: n, init: A_NONE },
  { name: 'meta', size: 6, init: -1 },
];

// ---- Text state ----
export const TMARK = 0, PMARK = 1, AUX = 2, TFOUND = 3, TMETA = 4;
/** Meta: current alignment (pattern starts under text[shift]), last compared positions, hashes. */
export const TM_SHIFT = 0, TM_I = 1, TM_J = 2, TM_MATCHES = 3, TM_WHASH = 4, TM_PHASH = 5, TM_DONE = 6, TM_PRE = 7;
/** Marks: compared and equal, compared and different, known to match without comparing (KMP). */
export const T_NONE = 0, T_MATCH = 1, T_MISMATCH = 2, T_KNOWN = 3;
/** Pattern marks while building KMP's prefix table: i is the position being filled, k the prefix length tried. */
export const P_NONE = 0, P_MATCH = 1, P_MISMATCH = 2, P_KNOWN = 3, P_PRE_I = 4, P_PRE_K = 5;

export const textSpecs = (n: number, m: number) => [
  { name: 'textMark', size: n, init: T_NONE },
  { name: 'patternMark', size: m, init: P_NONE },
  { name: 'aux', size: m, init: -1 },     // KMP prefix table / Horspool shift for each pattern position
  { name: 'found', size: n, init: 0 },    // how many matches cover each text character
  { name: 'meta', size: 8, init: -1 },
];

// ---- Events (shared by both kinds, so one counter spec serves the lab) ----
export const SEV = {
  range: 0,    // a=lo, b=hi (half-open)
  probe: 1,    // a=index, b=sign(value − target), v=value
  answer: 2,   // a=index (or −1), b=1 if the target is there
  preCmp: 3,   // a=i, b=k, c=1 if pattern[i] == pattern[k]
  preSet: 4,   // a=i, v=value written to the table
  preDone: 5,
  align: 6,    // a=new shift, b=characters known to match, c=previous shift (−1 at start), v=char code that decided (Horspool) or −1
  cmp: 7,      // a=text index, b=pattern index, c=1 if equal
  hash: 8,     // a=shift, b=0 pattern / 1 first window / 2 roll, c=position added, v=hash value
  spurious: 9, // a=shift: hashes equal, characters differ
  found: 10,   // a=shift
  done: 11,    // a=number of matches
} as const;

export const C_CMP = 0, C_WINDOWS = 1, C_PRE = 2, C_HASH = 3, C_SPURIOUS = 4, C_MATCHES = 5;
export const SEARCH_COUNTERS = {
  names: ['Comparisons', 'Alignments tried', 'Preprocessing steps', 'Hash updates', 'Spurious hash hits', 'Matches found'] as const,
  counterOf: Int8Array.from([-1, C_CMP, -1, C_PRE, C_PRE, -1, C_WINDOWS, C_CMP, C_HASH, C_SPURIOUS, C_MATCHES, -1]),
};

/** Rabin–Karp parameters: CLRS's radix 256 and a small prime, so spurious hits actually happen. */
export const RK_BASE = 256, RK_MOD = 101;
