import { GENERATORS } from '../core/generators';
import { listSorts } from '../core/registry';
import { GRAPH_GENERATORS } from '../core/graph/generators';
import { listGraphAlgorithms } from '../core/graph/GraphRunner';
import type { Graph } from '../core/graph/types';
import { DP_GENERATORS, generatorsFor, SIZE_INFO } from '../core/dp/generators';
import { listDPAlgorithms } from '../core/dp/DPRunner';
import { DP_KINDS, type DPInput, type DPKind } from '../core/dp/types';
import { OPS_GENERATORS } from '../core/tree/ops';
import { listTreeStructures } from '../core/tree/TreeRunner';
import type { Op } from '../core/tree/types';
import { DSU_GENERATORS, type DSUWorkload } from '../core/dsu/ops';
import { listDSUVariants } from '../core/dsu/DSURunner';
import { ARRAY_GENERATORS, TEXT_GENERATORS } from '../core/search/inputs';
import { listSearchAlgorithms } from '../core/search/SearchRunner';
import { MAX_ARRAY, MAX_PATTERN, MAX_TEXT } from '../core/search/types';
import { parseCorpus } from '../searchEngine/corpus';
import { LEAF_SIZES, MATRIX_GENERATORS, MATRIX_SIZES, NUMBER_GENERATORS, POINT_GENERATORS } from '../core/dc/inputs';
import { listDCAlgorithms } from '../core/dc/DCRunner';
import { MAX_DIGITS, MAX_POINTS } from '../core/dc/types';
import { entryById, GROUPS, type Group } from '../reference/complexity';
import { QUIZ_GROUPS, type QuizGroup, type QuizStats } from '../reference/quiz';
import type { BenchRow } from '../bench/protocol';
import { load, storageAvailable } from './store';

export const CUSTOM_ID = 'custom';
export type Tab = 'visualize' | 'input' | 'benchmark';

export interface Settings {
  algorithmId: string;
  generatorId: string;
  n: number;
  seed: number;
  speed: number;
  tab: Tab;
}

export interface CustomInput { version: number; values: Float64Array }

/** Where playback was, tied to the exact run it belongs to. */
export interface Playback { runKey: string; cursor: number }

export type BenchStatus = 'idle' | 'running' | 'done' | 'stopped' | 'interrupted';

export interface BenchSaved {
  source: 'generated' | 'custom';
  sizes: string;
  repeats: number;
  rows: BenchRow[];
  status: BenchStatus;
  done: number;
  total: number;
  /** What was run, so an interrupted run can resume where it stopped. */
  request?: { ns: number[]; generatorIds: string[]; algorithmIds: string[]; seed: number; repeats: number; customVersion?: number };
}

export type Category = 'sorting' | 'graph' | 'dp' | 'trees' | 'dsu' | 'dc' | 'search' | 'engine' | 'reference';
export type GraphTab = 'visualize' | 'input';

export interface GraphSettings {
  algorithmId: string;
  generatorId: string;
  n: number;
  seed: number;
  start: number;
  speed: number;
  tab: GraphTab;
}

export interface GraphCustomInput { version: number; graph: Graph; text: string; directed: boolean }

export interface GraphLabState { settings: GraphSettings; custom: GraphCustomInput | null; playback: Playback | null }

export const DEFAULT_GRAPH_SETTINGS: GraphSettings = { algorithmId: 'bfs', generatorId: 'sparse', n: 12, seed: 7, start: 0, speed: 5, tab: 'visualize' };

export type DPTab = 'visualize' | 'input';

export interface DPSettings {
  algorithmId: string;
  generatorByKind: Record<DPKind, string>; // a generator id, or CUSTOM_ID
  sizeByKind: Record<DPKind, number>;
  seed: number;
  speed: number;
  tab: DPTab;
}

export interface DPCustomInput { version: number; input: DPInput; text: string }
export type DPCustomByKind = Partial<Record<DPKind, DPCustomInput>>;

export interface DPLabState { settings: DPSettings; custom: DPCustomByKind; playback: Playback | null }

export const DEFAULT_DP_SETTINGS: DPSettings = {
  algorithmId: 'fib-naive',
  generatorByKind: Object.fromEntries(DP_KINDS.map((k) => [k, generatorsFor(k)[0].id])) as Record<DPKind, string>,
  sizeByKind: Object.fromEntries(DP_KINDS.map((k) => [k, SIZE_INFO[k].initial])) as Record<DPKind, number>,
  seed: 3,
  speed: 10,
  tab: 'visualize',
};

export type TreeTab = 'visualize' | 'compare' | 'input';
export const TREE_T_OPTIONS = [2, 3, 4, 5, 8, 16];

export interface TreeSettings { algorithmId: string; generatorId: string; n: number; seed: number; t: number; speed: number; tab: TreeTab }
export interface TreeCustomInput { version: number; ops: Op[]; text: string }
export interface TreeLabState { settings: TreeSettings; custom: TreeCustomInput | null; playback: Playback | null }
export const DEFAULT_TREE_SETTINGS: TreeSettings = { algorithmId: 'avl', generatorId: 'random', n: 12, seed: 11, t: 2, speed: 2, tab: 'visualize' };

export type DSUTab = 'visualize' | 'compare' | 'input';
export interface DSUSettings { algorithmId: string; generatorId: string; n: number; seed: number; speed: number; tab: DSUTab }
export interface DSUCustomInput { version: number; workload: DSUWorkload; text: string }
export interface DSULabState { settings: DSUSettings; custom: DSUCustomInput | null; playback: Playback | null }
export const DEFAULT_DSU_SETTINGS: DSUSettings = { algorithmId: 'dsu-compress', generatorId: 'chain', n: 10, seed: 4, speed: 2, tab: 'visualize' };

export type SearchTab = 'visualize' | 'compare' | 'input';
export interface SearchSettings {
  algorithmId: string;
  arrayGen: string; arrayN: number; arraySeed: number;
  /** null = a value picked from the array */
  target: number | null;
  textGen: string; textN: number; textSeed: number;
  /** null = the input's suggested pattern */
  pattern: string | null;
  speed: number;
  tab: SearchTab;
}
export interface SearchCustom {
  array: { version: number; values: number[]; text: string } | null;
  text: { version: number; text: string } | null;
}
export interface SearchLabState { settings: SearchSettings; custom: SearchCustom; playback: Playback | null }
export const DEFAULT_SEARCH_SETTINGS: SearchSettings = {
  algorithmId: 'kmp', arrayGen: 'random', arrayN: 31, arraySeed: 5, target: null,
  textGen: 'prose', textN: 300, textSeed: 1, pattern: null, speed: 5, tab: 'visualize',
};

export type DCView = 'picture' | 'tree';
export type DCTab = 'visualize' | 'bench' | 'input';
export interface DCSettings {
  algorithmId: string;
  numGen: string; digits: number; numSeed: number;
  matGen: string; matN: number; leaf: number; matSeed: number;
  ptGen: string; ptN: number; ptSeed: number;
  view: DCView; speed: number; tab: DCTab;
}
export interface DCCustom {
  numbers: { version: number; x: string; y: string } | null;
  points: { version: number; xs: number[]; ys: number[]; text: string } | null;
}
export interface DCLabState { settings: DCSettings; custom: DCCustom; playback: Playback | null }
export const DEFAULT_DC_SETTINGS: DCSettings = {
  algorithmId: 'karatsuba', numGen: 'random', digits: 8, numSeed: 3, matGen: 'digits', matN: 4, leaf: 1, matSeed: 2,
  ptGen: 'uniform', ptN: 40, ptSeed: 7, view: 'picture', speed: 5, tab: 'visualize',
};

export type EngineView = 'try' | 'index' | 'intersect' | 'bm25' | 'pagerank' | 'autocomplete' | 'typo' | 'documents';
export const ENGINE_VIEWS: { id: EngineView; name: string }[] = [
  { id: 'try', name: 'Try the search engine' },
  { id: 'index', name: '1 \u00b7 Inverted index' },
  { id: 'intersect', name: '2 \u00b7 Posting-list intersection' },
  { id: 'bm25', name: '3 \u00b7 BM25 ranking' },
  { id: 'pagerank', name: '4 \u00b7 PageRank' },
  { id: 'autocomplete', name: '5 \u00b7 Autocomplete (trie)' },
  { id: 'typo', name: '6 \u00b7 Typo tolerance' },
  { id: 'documents', name: 'Edit the documents' },
];
export interface EngineSettings {
  view: EngineView;
  query: string;
  k1: number; b: number;
  damping: number;
  prWeight: number;
  prefix: string;
  typoWord: string;
  speed: number;
}
/** `corpus` is the edited source, or null for the built-in pages. */
export interface EngineLabState { settings: EngineSettings; corpus: string | null }
export const DEFAULT_ENGINE_SETTINGS: EngineSettings = {
  view: 'try', query: 'shortest path graph', k1: 1.2, b: 0.75, damping: 0.85, prWeight: 0.2, prefix: 'se', typoWord: 'serch', speed: 5,
};

export type ReferenceView = 'cheatsheet' | 'quiz';
export const REFERENCE_VIEWS: { id: ReferenceView; name: string }[] = [
  { id: 'cheatsheet', name: 'Complexity cheat sheet' },
  { id: 'quiz', name: 'Quiz' },
];
export type QuizMode = 'choice' | 'flash';
export const QUIZ_COUNTS = [5, 10, 20, 40];
export interface ReferenceSettings {
  view: ReferenceView;
  group: Group | 'all';
  query: string;
  entryId: string | null;
  quizGroups: QuizGroup[];
  quizCount: number;
  quizMode: QuizMode;
}
export interface ReferenceLabState { settings: ReferenceSettings; stats: QuizStats }
export const DEFAULT_REFERENCE_SETTINGS: ReferenceSettings = {
  view: 'cheatsheet', group: 'all', query: '', entryId: null, quizGroups: [...QUIZ_GROUPS], quizCount: 10, quizMode: 'choice',
};

export interface LabState {
  persistent: boolean;
  category: Category;
  reference: ReferenceLabState;
  search: SearchLabState;
  engine: EngineLabState;
  dc: DCLabState;
  dsu: DSULabState;
  trees: TreeLabState;
  graph: GraphLabState;
  dp: DPLabState;
  settings: Settings;
  custom: CustomInput | null;
  playback: Playback | null;
  bench: BenchSaved;
}

export const DEFAULT_SETTINGS: Settings = { algorithmId: 'quick', generatorId: 'random', n: 40, seed: 42, speed: 60, tab: 'visualize' };
export const DEFAULT_BENCH: BenchSaved = { source: 'generated', sizes: '1000, 10000, 100000', repeats: 3, rows: [], status: 'idle', done: 0, total: 0 };

const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);

/** Load everything, discarding anything stale or malformed (e.g. an algorithm that no longer exists). */
/**
 * Loads every lab's saved state. `overrides` replaces stored values key by key (a shared link):
 * they go through exactly the same validation, so a bad link can't put a lab in a broken state.
 */
export async function loadLab(overrides?: ReadonlyMap<string, unknown>): Promise<LabState> {
  const get = <T,>(key: string): Promise<T | undefined> => (overrides?.has(key) ? Promise.resolve(overrides.get(key) as T | undefined) : load<T>(key));
  const [persistent, s, c, p, b, lab, gs, gc, gp, ds, dc, dpb, ts, tc, tp, us, uc, up, rs, ss, sc, sp, es, ec, dcs, dcu, dp2, qs] = await Promise.all([
    storageAvailable(),
    get<Partial<Settings>>('settings'),
    get<CustomInput>('custom'),
    get<Playback>('playback'),
    get<BenchSaved>('bench'),
    get<{ category?: unknown }>('lab'),
    get<Partial<GraphSettings>>('graph-settings'),
    get<GraphCustomInput>('graph-custom'),
    get<Playback>('graph-playback'),
    get<Partial<DPSettings>>('dp-settings'),
    get<DPCustomByKind>('dp-custom'),
    get<Playback>('dp-playback'),
    get<Partial<TreeSettings>>('tree-settings'),
    get<TreeCustomInput>('tree-custom'),
    get<Playback>('tree-playback'),
    get<Partial<DSUSettings>>('dsu-settings'),
    get<DSUCustomInput>('dsu-custom'),
    get<Playback>('dsu-playback'),
    get<Partial<ReferenceSettings>>('reference-settings'),
    get<Partial<SearchSettings>>('search-settings'),
    get<SearchCustom>('search-custom'),
    get<Playback>('search-playback'),
    get<Partial<EngineSettings>>('engine-settings'),
    get<string>('engine-corpus'),
    get<Partial<DCSettings>>('dc-settings'),
    get<DCCustom>('dc-custom'),
    get<Playback>('dc-playback'),
    get<QuizStats>('quiz-stats'),
  ]);

  const custom = c && c.values instanceof Float64Array && isInt(c.version) ? c : null;
  const algoIds = new Set(listSorts().map((a) => a.id));
  const genIds = new Set(GENERATORS.map((g) => g.id));

  const settings: Settings = { ...DEFAULT_SETTINGS };
  if (s) {
    if (typeof s.algorithmId === 'string' && algoIds.has(s.algorithmId)) settings.algorithmId = s.algorithmId;
    if (typeof s.generatorId === 'string' && (genIds.has(s.generatorId) || (s.generatorId === CUSTOM_ID && custom))) settings.generatorId = s.generatorId;
    if (isInt(s.n) && s.n >= 0) settings.n = s.n;
    if (isInt(s.seed)) settings.seed = s.seed;
    if (typeof s.speed === 'number' && s.speed > 0) settings.speed = s.speed;
    if (s.tab === 'visualize' || s.tab === 'input' || s.tab === 'benchmark') settings.tab = s.tab;
  }

  const playback = p && typeof p.runKey === 'string' && isInt(p.cursor) ? p : null;

  let bench = DEFAULT_BENCH;
  if (b && Array.isArray(b.rows)) {
    bench = { ...DEFAULT_BENCH, ...b };
    if (bench.source === 'custom' && !custom) bench.source = 'generated';
    // A run that was still going when the page went away was interrupted, not finished.
    if (bench.status === 'running') bench.status = 'interrupted';
  }

  const known: Category[] = ['graph', 'dp', 'trees', 'dsu', 'dc', 'search', 'engine', 'reference'];
  const category: Category = known.includes(lab?.category as Category) ? (lab!.category as Category) : 'sorting';
  return {
    persistent, category, settings, custom, playback, bench,
    graph: loadGraphState(gs, gc, gp), dp: loadDPState(ds, dc, dpb), trees: loadTreeState(ts, tc, tp), dsu: loadDSUState(us, uc, up),
    reference: loadReferenceState(rs, qs),
    search: loadSearchState(ss, sc, sp),
    engine: loadEngineState(es, ec),
    dc: loadDCState(dcs, dcu, dp2),
  };
}

function loadDCState(s: Partial<DCSettings> | undefined, c: DCCustom | undefined, p: Playback | undefined): DCLabState {
  const custom: DCCustom = { numbers: null, points: null };
  const nm = c?.numbers;
  if (nm && isInt(nm.version) && typeof nm.x === 'string' && typeof nm.y === 'string' && /^\d{1,64}$/.test(nm.x) && /^\d{1,64}$/.test(nm.y)) custom.numbers = nm;
  const pt = c?.points;
  if (pt && isInt(pt.version) && Array.isArray(pt.xs) && Array.isArray(pt.ys) && pt.xs.length === pt.ys.length && pt.xs.length >= 2 && pt.xs.length <= MAX_POINTS
    && [...pt.xs, ...pt.ys].every((v) => typeof v === 'number' && Number.isFinite(v)) && typeof pt.text === 'string') custom.points = pt;
  const settings: DCSettings = { ...DEFAULT_DC_SETTINGS };
  const gen = (v: unknown, list: { id: string }[], customOk: boolean) => typeof v === 'string' && (list.some((g) => g.id === v) || (v === CUSTOM_ID && customOk));
  if (s) {
    if (typeof s.algorithmId === 'string' && listDCAlgorithms().some((a) => a.id === s.algorithmId)) settings.algorithmId = s.algorithmId;
    if (gen(s.numGen, NUMBER_GENERATORS, !!custom.numbers)) settings.numGen = s.numGen!;
    if (gen(s.matGen, MATRIX_GENERATORS, false)) settings.matGen = s.matGen!;
    if (gen(s.ptGen, POINT_GENERATORS, !!custom.points)) settings.ptGen = s.ptGen!;
    if (isInt(s.digits) && s.digits >= 1 && s.digits <= MAX_DIGITS) settings.digits = s.digits;
    if (isInt(s.matN) && MATRIX_SIZES.includes(s.matN)) settings.matN = s.matN;
    if (isInt(s.leaf) && LEAF_SIZES.includes(s.leaf)) settings.leaf = s.leaf;
    if (isInt(s.ptN) && s.ptN >= 2 && s.ptN <= MAX_POINTS) settings.ptN = s.ptN;
    for (const k of ['numSeed', 'matSeed', 'ptSeed'] as const) if (isInt(s[k])) settings[k] = s[k]!;
    if (s.view === 'picture' || s.view === 'tree') settings.view = s.view;
    if (typeof s.speed === 'number' && s.speed > 0) settings.speed = s.speed;
    if (s.tab === 'visualize' || s.tab === 'bench' || s.tab === 'input') settings.tab = s.tab;
  }
  const playback = p && typeof p.runKey === 'string' && isInt(p.cursor) ? p : null;
  return { settings, custom, playback };
}

function loadEngineState(s: Partial<EngineSettings> | undefined, corpus: string | undefined): EngineLabState {
  const settings: EngineSettings = { ...DEFAULT_ENGINE_SETTINGS };
  const num = (x: unknown, lo: number, hi: number) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
  const str = (x: unknown, max: number) => typeof x === 'string' && x.length <= max;
  if (s) {
    if (ENGINE_VIEWS.some((v) => v.id === s.view)) settings.view = s.view!;
    if (str(s.query, 200)) settings.query = s.query!;
    if (num(s.k1, 0, 3)) settings.k1 = s.k1!;
    if (num(s.b, 0, 1)) settings.b = s.b!;
    if (num(s.damping, 0, 0.95)) settings.damping = s.damping!;
    if (num(s.prWeight, 0, 1)) settings.prWeight = s.prWeight!;
    if (str(s.prefix, 40)) settings.prefix = s.prefix!;
    if (str(s.typoWord, 40)) settings.typoWord = s.typoWord!;
    if (typeof s.speed === 'number' && s.speed > 0) settings.speed = s.speed;
  }
  const ok = typeof corpus === 'string' && parseCorpus(corpus).ok;
  return { settings, corpus: ok ? corpus! : null };
}

function loadSearchState(s: Partial<SearchSettings> | undefined, c: SearchCustom | undefined, p: Playback | undefined): SearchLabState {
  const custom: SearchCustom = { array: null, text: null };
  const a = c?.array;
  if (a && isInt(a.version) && Array.isArray(a.values) && a.values.length > 0 && a.values.length <= MAX_ARRAY && a.values.every((x) => typeof x === 'number')
    && a.values.every((x, i) => i === 0 || a.values[i - 1] <= x) && typeof a.text === 'string') custom.array = a;
  const t = c?.text;
  if (t && isInt(t.version) && typeof t.text === 'string' && t.text.length > 0 && t.text.length <= MAX_TEXT) custom.text = t;
  const settings: SearchSettings = { ...DEFAULT_SEARCH_SETTINGS };
  if (s) {
    if (typeof s.algorithmId === 'string' && listSearchAlgorithms().some((x) => x.id === s.algorithmId)) settings.algorithmId = s.algorithmId;
    if (typeof s.arrayGen === 'string' && (ARRAY_GENERATORS.some((g) => g.id === s.arrayGen) || (s.arrayGen === CUSTOM_ID && custom.array))) settings.arrayGen = s.arrayGen;
    if (typeof s.textGen === 'string' && (TEXT_GENERATORS.some((g) => g.id === s.textGen) || (s.textGen === CUSTOM_ID && custom.text))) settings.textGen = s.textGen;
    if (isInt(s.arrayN) && s.arrayN >= 1 && s.arrayN <= MAX_ARRAY) settings.arrayN = s.arrayN;
    if (isInt(s.textN) && s.textN >= 1 && s.textN <= MAX_TEXT) settings.textN = s.textN;
    if (isInt(s.arraySeed)) settings.arraySeed = s.arraySeed;
    if (isInt(s.textSeed)) settings.textSeed = s.textSeed;
    if (s.target === null || (typeof s.target === 'number' && Number.isFinite(s.target))) settings.target = s.target ?? null;
    if (s.pattern === null || (typeof s.pattern === 'string' && s.pattern.length > 0 && s.pattern.length <= MAX_PATTERN)) settings.pattern = s.pattern ?? null;
    if (typeof s.speed === 'number' && s.speed > 0) settings.speed = s.speed;
    if (s.tab === 'visualize' || s.tab === 'compare' || s.tab === 'input') settings.tab = s.tab;
  }
  const playback = p && typeof p.runKey === 'string' && isInt(p.cursor) ? p : null;
  return { settings, custom, playback };
}

function loadReferenceState(s: Partial<ReferenceSettings> | undefined, q: QuizStats | undefined): ReferenceLabState {
  const settings: ReferenceSettings = { ...DEFAULT_REFERENCE_SETTINGS, quizGroups: [...DEFAULT_REFERENCE_SETTINGS.quizGroups] };
  if (s) {
    if (REFERENCE_VIEWS.some((v) => v.id === s.view)) settings.view = s.view!;
    if (s.group === 'all' || GROUPS.includes(s.group as Group)) settings.group = s.group!;
    if (typeof s.query === 'string') settings.query = s.query.slice(0, 100);
    if (typeof s.entryId === 'string' && entryById(s.entryId)) settings.entryId = s.entryId;
    if (Array.isArray(s.quizGroups)) {
      const groups = QUIZ_GROUPS.filter((g) => s.quizGroups!.includes(g));
      if (groups.length) settings.quizGroups = groups;
    }
    if (isInt(s.quizCount) && QUIZ_COUNTS.includes(s.quizCount)) settings.quizCount = s.quizCount;
    if (s.quizMode === 'choice' || s.quizMode === 'flash') settings.quizMode = s.quizMode;
  }
  const stats: QuizStats = {};
  if (q && typeof q === 'object') {
    for (const [id, v] of Object.entries(q)) if (v && isInt(v.seen) && isInt(v.wrong) && v.wrong >= 0 && v.wrong <= v.seen) stats[id] = { seen: v.seen, wrong: v.wrong };
  }
  return { settings, stats };
}

function loadDSUState(s: Partial<DSUSettings> | undefined, c: DSUCustomInput | undefined, p: Playback | undefined): DSULabState {
  const custom = c && isInt(c.version) && c.workload && isInt(c.workload.n) && Array.isArray(c.workload.ops) && typeof c.text === 'string' ? c : null;
  const settings: DSUSettings = { ...DEFAULT_DSU_SETTINGS };
  if (s) {
    if (typeof s.algorithmId === 'string' && listDSUVariants().some((v) => v.id === s.algorithmId)) settings.algorithmId = s.algorithmId;
    if (typeof s.generatorId === 'string' && (DSU_GENERATORS.some((g) => g.id === s.generatorId) || (s.generatorId === CUSTOM_ID && custom))) settings.generatorId = s.generatorId;
    if (isInt(s.n) && s.n >= 2) settings.n = s.n;
    if (isInt(s.seed)) settings.seed = s.seed;
    if (typeof s.speed === 'number' && s.speed > 0) settings.speed = s.speed;
    if (s.tab === 'visualize' || s.tab === 'compare' || s.tab === 'input') settings.tab = s.tab;
  }
  const playback = p && typeof p.runKey === 'string' && isInt(p.cursor) ? p : null;
  return { settings, custom, playback };
}

function loadTreeState(s: Partial<TreeSettings> | undefined, c: TreeCustomInput | undefined, p: Playback | undefined): TreeLabState {
  const custom = c && isInt(c.version) && Array.isArray(c.ops) && typeof c.text === 'string' ? c : null;
  const settings: TreeSettings = { ...DEFAULT_TREE_SETTINGS };
  if (s) {
    if (typeof s.algorithmId === 'string' && listTreeStructures().some((a) => a.id === s.algorithmId)) settings.algorithmId = s.algorithmId;
    if (typeof s.generatorId === 'string' && (OPS_GENERATORS.some((g) => g.id === s.generatorId) || (s.generatorId === CUSTOM_ID && custom))) settings.generatorId = s.generatorId;
    if (isInt(s.n) && s.n >= 1) settings.n = s.n;
    if (isInt(s.seed)) settings.seed = s.seed;
    if (isInt(s.t) && TREE_T_OPTIONS.includes(s.t)) settings.t = s.t;
    if (typeof s.speed === 'number' && s.speed > 0) settings.speed = s.speed;
    if (s.tab === 'visualize' || s.tab === 'compare' || s.tab === 'input') settings.tab = s.tab;
  }
  const playback = p && typeof p.runKey === 'string' && isInt(p.cursor) ? p : null;
  return { settings, custom, playback };
}

function loadDPState(s: Partial<DPSettings> | undefined, c: DPCustomByKind | undefined, p: Playback | undefined): DPLabState {
  const custom: DPCustomByKind = {};
  for (const k of DP_KINDS) {
    const x = c?.[k];
    if (x && isInt(x.version) && x.input?.kind === k && typeof x.text === 'string') custom[k] = x;
  }
  const settings: DPSettings = structuredClone(DEFAULT_DP_SETTINGS);
  if (s) {
    if (typeof s.algorithmId === 'string' && listDPAlgorithms().some((a) => a.id === s.algorithmId)) settings.algorithmId = s.algorithmId;
    for (const k of DP_KINDS) {
      const g = s.generatorByKind?.[k];
      if (typeof g === 'string' && ((g === CUSTOM_ID && custom[k]) || DP_GENERATORS.some((x) => x.id === g && x.kind === k))) settings.generatorByKind[k] = g;
      const n = s.sizeByKind?.[k];
      if (isInt(n) && n >= SIZE_INFO[k].min) settings.sizeByKind[k] = n;
    }
    if (isInt(s.seed)) settings.seed = s.seed;
    if (typeof s.speed === 'number' && s.speed > 0) settings.speed = s.speed;
    if (s.tab === 'visualize' || s.tab === 'input') settings.tab = s.tab;
  }
  const playback = p && typeof p.runKey === 'string' && isInt(p.cursor) ? p : null;
  return { settings, custom, playback };
}

function loadGraphState(s: Partial<GraphSettings> | undefined, c: GraphCustomInput | undefined, p: Playback | undefined): GraphLabState {
  const custom = c && isInt(c.version) && c.graph && Array.isArray(c.graph.labels) && Array.isArray(c.graph.edges) ? c : null;
  const settings: GraphSettings = { ...DEFAULT_GRAPH_SETTINGS };
  if (s) {
    if (typeof s.algorithmId === 'string' && listGraphAlgorithms().some((a) => a.id === s.algorithmId)) settings.algorithmId = s.algorithmId;
    if (typeof s.generatorId === 'string' && (GRAPH_GENERATORS.some((g) => g.id === s.generatorId) || (s.generatorId === CUSTOM_ID && custom))) settings.generatorId = s.generatorId;
    if (isInt(s.n) && s.n >= 1) settings.n = s.n;
    if (isInt(s.seed)) settings.seed = s.seed;
    if (isInt(s.start) && s.start >= 0) settings.start = s.start;
    if (typeof s.speed === 'number' && s.speed > 0) settings.speed = s.speed;
    if (s.tab === 'visualize' || s.tab === 'input') settings.tab = s.tab;
  }
  const playback = p && typeof p.runKey === 'string' && isInt(p.cursor) ? p : null;
  return { settings, custom, playback };
}
