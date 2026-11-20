import { mulberry32, type Rng } from '../core/generators';
import { ENTRIES, type AlgoEntry, type DSEntry, type Entry, type Group } from './complexity';

/**
 * Quiz questions. A template knows its right answer(s) and a pool of wrong ones; drawing a question
 * picks one right answer and three wrong ones with a seeded RNG, then shuffles them. Templates are
 * generated from the cheat-sheet data, so the quiz can never disagree with the sheet.
 */

export type QuizGroup = Group | 'Concepts';
export const QUIZ_GROUPS: QuizGroup[] = ['Data structures', 'Sorting', 'Searching', 'Graphs', 'Dynamic programming', 'Divide and conquer', 'Concepts'];

export interface QuestionTemplate {
  id: string;
  group: QuizGroup;
  prompt: string;
  correct: string[];   // any one of these is a right answer
  wrong: string[];     // at least three
  explanation: string;
  entryId?: string;
}

export interface Question {
  id: string;
  group: QuizGroup;
  prompt: string;
  options: string[];
  answer: number;      // index into options
  explanation: string;
  entryId?: string;
}

// Families of answers that can stand in for each other as distractors. A value is quizzed only if
// it belongs to a family, so every distractor is the same "shape" as the right answer.
const POOLS: string[][] = [
  ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'O(n²)', 'O(n³)', 'O(α(n))'],
  ['O(φⁿ)', 'O(n)', 'O(n log n)', 'O(n²)', 'O(n³)'],
  ['O(V + E)', 'O(V²)', 'O(V · E)', 'O(V³)', 'O(E log V)', 'O((V + E) log V)', 'O(E log E)', 'O(V)', 'O(E)'],
  ['O(n + m)', 'O(n · m)', 'O(m)', 'O(n log m)', 'O(m²)'],
  ['O(m · n)', 'O(m + n)', 'O(min(m, n))', 'O(m · n²)', 'O(log(m · n))'],
  ['O(n + k)', 'O(n · k)', 'O(k)', 'O(n log k)', 'O(k log n)'],
  ['O(d(n + b))', 'O(n + b)', 'O(d · n · b)', 'O(n · b)', 'O(d + n)'],
  ['O(L)', 'O(L log n)', 'O(n · L)', 'O(L²)'],
  ['O(n · W)', 'O(n + W)', 'O(W)', 'O(n² · W)', 'O(n log W)'],
  ['O(A · c)', 'O(A + c)', 'O(A)', 'O(A² · c)', 'O(c log A)'],
  ['O(n^1.585)', 'O(n^2.807)', 'O(n\u00b2)', 'O(n\u00b3)', 'O(n log\u00b2 n)'],
];

// Values that are equivalent (or close enough to argue about) never appear as each other's distractors.
const EQUIVALENT: string[][] = [
  ['O(E log V)', 'O(E log E)', 'O((V + E) log V)'], // log E ≤ 2 log V; equal for connected graphs
  ['O(1)', 'O(α(n))'],                          // α(n) ≤ 4 in practice
];

const poolFor = (value: string) => POOLS.find((p) => p.includes(value));
function distractors(value: string): string[] | null {
  const pool = poolFor(value);
  if (!pool) return null;
  const same = EQUIVALENT.find((g) => g.includes(value)) ?? [value];
  const wrong = pool.filter((v) => v !== value && !same.includes(v));
  return wrong.length >= 3 ? wrong : null;
}

function costTemplate(id: string, group: QuizGroup, prompt: string, value: string, explanation: string, entryId: string): QuestionTemplate[] {
  const wrong = distractors(value);
  return wrong ? [{ id, group, prompt, correct: [value], wrong, explanation, entryId }] : [];
}

function algoSummary(e: AlgoEntry) {
  const time = e.best === e.worst && e.avg === e.worst ? `${e.worst} time` : `best ${e.best}, average ${e.avg}, worst ${e.worst}`;
  return `${e.name}: ${time}, ${e.space} space.`;
}

const ARGUABLE_SPACE = ['quick-sort', 'quickselect', 'lcs', 'edit-distance', 'knapsack', 'fib-memo'];

function algoTemplates(e: AlgoEntry): QuestionTemplate[] {
  const out: QuestionTemplate[] = [];
  const explain = `${algoSummary(e)} Watch out: ${e.gotcha}`;
  const allSame = e.best === e.worst && e.avg === e.worst;
  if (allSame) out.push(...costTemplate(`${e.id}:time`, e.group, `What is the time complexity of ${e.name}?`, e.worst, explain, e.id));
  else {
    out.push(...costTemplate(`${e.id}:worst`, e.group, `What is the worst-case time of ${e.name}?`, e.worst, explain, e.id));
    if (e.avg !== e.worst) out.push(...costTemplate(`${e.id}:avg`, e.group, `What is the average-case time of ${e.name}?`, e.avg, explain, e.id));
    if (e.best !== e.avg) out.push(...costTemplate(`${e.id}:best`, e.group, `What is the best-case time of ${e.name}?`, e.best, explain, e.id));
  }
  // Space is quizzed only where the answer isn't arguable: graph space depends on whether you count the
  // graph, and these have a well-known variant with less space (iterative, one-row, bottom-up).
  if (e.group !== 'Graphs' && !ARGUABLE_SPACE.includes(e.id)) out.push(...costTemplate(`${e.id}:space`, e.group, `How much extra space does ${e.name} use?`, e.space, explain, e.id));
  return out;
}

function dsTemplates(e: DSEntry): QuestionTemplate[] {
  const out: QuestionTemplate[] = [];
  for (const o of e.ops) {
    const key = o.op.toLowerCase().replace(/[^a-z]+/g, '-');
    const explain = `${e.name}, ${o.op.toLowerCase()}: ${o.cost}${o.amortized ? ' amortized' : ''}${o.worst ? `, worst ${o.worst}` : ''}. Watch out: ${e.gotcha}`;
    const q = (qualifier: string) => `${e.name}: how long does \u201c${o.op.toLowerCase()}\u201d take${qualifier}?`;
    if (o.worst) {
      out.push(...costTemplate(`${e.id}:${key}`, e.group, q(o.amortized ? ', amortized' : ' on average'), o.cost, explain, e.id));
      out.push(...costTemplate(`${e.id}:${key}:worst`, e.group, q(o.amortized ? ' in the worst case for a single call' : ' in the worst case'), o.worst, explain, e.id));
    } else {
      out.push(...costTemplate(`${e.id}:${key}`, e.group, q(o.amortized ? ' (amortized)' : ''), o.cost, explain, e.id));
    }
  }
  return out;
}

function sortPropertyTemplates(): QuestionTemplate[] {
  const sorts = ENTRIES.filter((e): e is AlgoEntry => e.kind === 'algo' && e.group === 'Sorting');
  const names = (f: (e: AlgoEntry) => boolean) => sorts.filter(f).map((e) => e.name);
  return [
    {
      id: 'sort:stable', group: 'Sorting', prompt: 'Which of these sorting algorithms is stable?',
      correct: names((e) => e.stable === true), wrong: names((e) => e.stable === false),
      explanation: `Stable: ${names((e) => e.stable === true).join(', ')}. Not stable: ${names((e) => e.stable === false).join(', ')}. Stable means equal keys keep their original order.`,
    },
    {
      id: 'sort:unstable', group: 'Sorting', prompt: 'Which of these sorting algorithms is NOT stable?',
      correct: names((e) => e.stable === false), wrong: names((e) => e.stable === true),
      explanation: `Not stable: ${names((e) => e.stable === false).join(', ')}. They move elements over long distances, which can jump an element past an equal one.`,
    },
    {
      id: 'sort:not-in-place', group: 'Sorting', prompt: 'Which of these sorting algorithms needs extra memory proportional to the input (is not in place)?',
      correct: names((e) => e.inPlace === false), wrong: names((e) => e.inPlace === true),
      explanation: `Not in place: ${names((e) => e.inPlace === false).join(', ')}. In place (O(1) or O(log n) extra): ${names((e) => e.inPlace === true).join(', ')}.`,
    },
  ];
}

const C = (id: string, prompt: string, correct: string, wrong: [string, string, string], explanation: string, entryId?: string): QuestionTemplate =>
  ({ id: `concept:${id}`, group: 'Concepts', prompt, correct: [correct], wrong, explanation, entryId });

export const CONCEPT_QUESTIONS: QuestionTemplate[] = [
  C('lower-bound', 'What is the lower bound on the number of comparisons for any comparison-based sort?', 'Ω(n log n)', ['Ω(n)', 'Ω(log n)', 'Ω(n²)'],
    'There are n! possible orders and each comparison has two outcomes, so a decision tree needs height log₂(n!) ≈ n log n. Counting and radix sort beat it by not comparing.'),
  C('amortized', 'What does “O(1) amortized” mean for appending to a dynamic array?', 'Any sequence of n appends costs O(n) in total, though a single append can cost O(n)', ['Every append costs O(1)', 'The average over random inputs is O(1)', 'It is O(1) with high probability'],
    'Amortized is a guarantee about sequences, not averages over inputs: doubling the capacity means resizes copy 1 + 2 + 4 + … < 2n elements over n appends.', 'dynamic-array'),
  C('average-vs-amortized', 'Hash table lookups are O(1) on average. What does “average” refer to here?', 'The expected cost assuming keys hash evenly across buckets', ['The cost of a sequence of operations divided by its length', 'The cost on the best possible input', 'The median cost over all keys'],
    'Average-case depends on an assumption about the input or hash function; adversarial keys can make every lookup O(n). Amortized needs no such assumption.', 'hash-table'),
  C('build-heap', 'How long does it take to build a binary heap from an unsorted array of n items (bottom-up heapify)?', 'O(n)', ['O(n log n)', 'O(log n)', 'O(n²)'],
    'Most nodes sit near the bottom and sift down only a short way; the sum of heights is under 2n. Inserting items one by one would be O(n log n).', 'binary-heap'),
  C('dijkstra-negative', 'Why can Dijkstra’s algorithm give wrong answers with negative edge weights?', 'It finalizes a vertex as soon as it is popped, but a negative edge found later could still shorten its path', ['The heap cannot store negative numbers', 'It loops forever on negative edges', 'It only works on undirected graphs'],
    'Dijkstra assumes a popped vertex’s distance can never improve. Negative edges break that; Bellman–Ford handles them and also detects negative cycles.', 'dijkstra'),
  C('bfs-weighted', 'BFS finds shortest paths in which kind of graph?', 'Unweighted (or all edges with equal weight)', ['Any weighted graph', 'Only directed acyclic graphs', 'Graphs with non-negative weights'],
    'BFS minimizes the number of edges. With different weights, a path with more edges can be cheaper, so you need Dijkstra.', 'bfs'),
  C('binary-search-ll', 'Why doesn’t binary search help on a linked list?', 'Reaching the middle element takes O(n), so there is no random access', ['Linked lists can’t be sorted', 'It only works on numbers', 'It would need O(n) extra memory'],
    'Binary search relies on O(1) access to the middle. A skip list or balanced tree gives O(log n) search on linked structures.', 'binary-search'),
  C('quick-worst', 'When does quick sort with a “first element” pivot hit its O(n²) worst case?', 'On input that is already sorted (or reverse sorted)', ['On random input', 'When all values are distinct', 'When n is a power of two'],
    'Each partition then peels off one element, giving n levels of O(n) work. Random or median-of-three pivots make this very unlikely.', 'quick-sort'),
  C('master-merge', 'Which complexity solves the recurrence T(n) = 2T(n/2) + O(n)?', 'O(n log n)', ['O(n)', 'O(n²)', 'O(log n)'],
    'By the master theorem a = 2, b = 2, f(n) = n = n^(log_b a), so the work is the same at each of log n levels: O(n log n). This is merge sort.', 'merge-sort'),
  C('master-binary', 'Which complexity solves the recurrence T(n) = T(n/2) + O(1)?', 'O(log n)', ['O(1)', 'O(n)', 'O(n log n)'],
    'Constant work per level, and halving reaches 1 after log₂ n levels. This is binary search.', 'binary-search'),
  C('master-quickselect', 'Which complexity solves T(n) = T(n/2) + O(n)?', 'O(n)', ['O(n log n)', 'O(log n)', 'O(n²)'],
    'The work is n + n/2 + n/4 + … < 2n. This is quickselect’s average case: it recurses into one side only.', 'quickselect'),
  C('dp-requirements', 'Which two properties make a problem a good fit for dynamic programming?', 'Optimal substructure and overlapping subproblems', ['Sorted input and a monotone answer', 'A greedy choice property and a matroid', 'Independent subproblems and no recursion'],
    'Optimal substructure lets you build answers from sub-answers; overlap means caching them pays off. Without overlap, plain divide and conquer is enough.'),
  C('greedy-coins', 'For coins {1, 3, 4} and amount 6, what does “biggest coin first” (greedy) produce?', '3 coins (4 + 1 + 1), while the best is 2 (3 + 3)', ['2 coins, the optimum', '6 coins', 'No solution'],
    'Greedy is only guaranteed optimal for “canonical” coin systems like 1, 5, 10, 25. Dynamic programming always finds the minimum.', 'coin-change'),
  C('knapsack-pseudo', 'Why is the O(n · W) knapsack algorithm called pseudo-polynomial?', 'W is a numeric value, so it can be exponential in the number of bits used to write the input', ['It only works for small n', 'It uses randomness', 'It is polynomial only on average'],
    'Doubling the number of digits in W can square its value. 0/1 knapsack is NP-hard; the DP is fast only when W is small.', 'knapsack'),
  C('dsu-both', 'What does union-find need to reach near-constant O(α(n)) time per operation?', 'Union by rank (or size) and path compression together', ['Path compression alone', 'Union by rank alone', 'A hash table of representatives'],
    'Either alone gives O(log n) (amortized for compression). Together they give the inverse Ackermann bound, at most 4 for any realistic n.', 'union-find'),
  C('avl-height', 'Why is every operation on an AVL tree O(log n)?', 'Rotations keep the two subtrees of every node within 1 in height, so the height stays O(log n)', ['It stores keys in sorted arrays', 'It never needs more than one rotation', 'Each node keeps a pointer to the minimum'],
    'The balance rule bounds the height by about 1.44 log₂ n, and search, insert and delete all walk one root-to-leaf path.', 'avl'),
  C('btree-why', 'Why do databases use B-trees instead of binary search trees?', 'Wide nodes match disk pages, so a lookup reads only a few pages', ['B-trees have better Big-O complexity', 'Binary trees can’t store duplicate keys', 'B-trees never need rebalancing'],
    'Both are O(log n), but a B-tree with hundreds of keys per node has a height of 3–4 for billions of rows. Disk reads dominate, not comparisons.', 'btree'),
  C('hash-worst', 'When do hash table operations degrade to O(n)?', 'When many keys collide into the same bucket', ['When the table is empty', 'When keys are inserted in sorted order', 'When the table holds strings'],
    'Collisions chain up in one bucket. Good hash functions, resizing at a load factor, and randomized seeds keep chains short.', 'hash-table'),
  C('adj-choice', 'For a sparse graph with V = 10⁶ and E = 3 · 10⁶, which representation should you use?', 'Adjacency list: O(V + E) memory', ['Adjacency matrix: O(1) edge checks', 'Edge list sorted by weight', 'Either; they use the same memory'],
    'A matrix would need 10¹² cells. Lists use memory proportional to the edges that exist.', 'adj-list'),
  C('topo-cycle', 'What does it mean if Kahn’s topological sort finishes with vertices left over?', 'The graph has a cycle', ['The graph is disconnected', 'The graph has negative edges', 'The graph is a tree'],
    'Vertices on a cycle never reach in-degree 0, so they are never queued. A topological order exists only for a DAG.', 'topo-sort'),
  C('two-sum', 'What is the fastest way to find two numbers in an unsorted array that add to a target?', 'One pass with a hash set of numbers seen so far: O(n)', ['Sort, then two pointers: O(n)', 'Check every pair: O(n log n)', 'Binary search for each number: O(log n)'],
    'For each x, check whether target − x is already in the set. Sorting plus two pointers also works but costs O(n log n).', 'hash-table'),
  C('inverted-index', 'What does a search engine\u2019s inverted index map?', 'Each word to the list of documents that contain it', ['Each document to the words it contains', 'Each URL to the pages that link to it', 'Each query to its cached results'],
    'That list is a posting list. A query looks up its words\u2019 lists instead of scanning every document, and lists sorted by document id can be intersected with two pointers.', 'hash-table'),
  C('intersect-order', 'Why intersect posting lists starting with the shortest?', 'The running result can only shrink, so every later merge is cheap, and an empty result stops early', ['Short lists contain the most relevant pages', 'It is needed for correctness', 'Long lists are not sorted'],
    'Intersection is commutative, so any order is correct; shortest-first just does the least work. Merging lists of lengths a and b costs O(a + b).'),
  C('pagerank-damping', 'In PageRank, what does the damping factor d (usually 0.85) mean?', 'The chance the random surfer follows a link instead of jumping to a random page', ['The fraction of links that are ignored', 'How fast the ranks decay with each iteration', 'The share of a page\u2019s rank it keeps for itself'],
    'With probability 1 \u2212 d the surfer jumps anywhere. That jump makes the ranks well defined even with dead ends and closed loops, and makes power iteration converge.'),
  C('bm25-saturation', 'In BM25, what happens to a word\u2019s contribution as it repeats more in one document?', 'It keeps growing but levels off toward a limit (k1 + 1 times its idf)', ['It grows linearly with the count', 'Only the first occurrence counts', 'It shrinks, to punish keyword stuffing'],
    'tf\u00b7(k1 + 1)/(tf + k1\u00b7norm) saturates. Combined with idf (rare words matter more) and length normalisation, this is why BM25 beats raw word counts.'),
  C('karatsuba-recurrence', 'Karatsuba multiplies two n-digit numbers with three half-size products. What does that give?', 'O(n^log₂3) ≈ O(n^1.585)', ['O(n log n)', 'O(n²)', 'O(n^1.5)'],
    'T(n) = 3T(n/2) + O(n). The leaves dominate: 3^log₂n = n^log₂3. Four products would give back n².', 'karatsuba'),
  C('strassen-tradeoff', 'Strassen saves one of eight half-size matrix products. What does it pay instead?', 'More matrix additions: 18 per level instead of 4', ['Extra memory only', 'Lower precision in every product', 'A random pivot'],
    'Additions cost O(n²) per level and multiplications dominate asymptotically, so 7T(n/2) + O(n²) = O(n^2.807). The bigger constant is why it only wins above a crossover size.', 'strassen'),
  C('closest-strip', 'In the closest-pair algorithm, why is the combine step linear?', 'Each point in the strip only needs comparing with at most 7 points above it', ['The strip always holds at most 7 points', 'Points are hashed into a grid', 'Only the two middle points are compared'],
    'Inside a δ × 2δ box, points from the same half are at least δ apart, so only a few fit. The strip itself can hold all n points.', 'closest-pair'),
  C('log-base', 'Is O(log₂ n) different from O(log₁₀ n)?', 'No: logs of different bases differ by a constant factor', ['Yes: base 2 grows faster', 'Yes: base 10 grows faster', 'Only for n below 1000'],
    'log_a n = log_b n / log_b a, and Big-O ignores constant factors. That is why we just write O(log n).'),
];

let bank: QuestionTemplate[] | null = null;
export function questionBank(): QuestionTemplate[] {
  if (bank) return bank;
  const generated = ENTRIES.flatMap((e: Entry) => (e.kind === 'algo' ? algoTemplates(e) : dsTemplates(e)));
  bank = [...generated, ...sortPropertyTemplates(), ...CONCEPT_QUESTIONS];
  return bank;
}

const pick = <T>(arr: readonly T[], rng: Rng) => arr[Math.floor(rng() * arr.length)];
function shuffle<T>(arr: T[], rng: Rng): T[] {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

/** One concrete question: one right answer, three wrong ones, shuffled. */
export function drawQuestion(t: QuestionTemplate, rng: Rng): Question {
  const right = pick(t.correct, rng);
  const wrong = shuffle(t.wrong.filter((w) => !t.correct.includes(w)), rng).slice(0, 3);
  const options = shuffle([right, ...wrong], rng);
  return { id: t.id, group: t.group, prompt: t.prompt, options, answer: options.indexOf(right), explanation: t.explanation, entryId: t.entryId };
}

export interface QuestionStats { seen: number; wrong: number }
export type QuizStats = Record<string, QuestionStats>;

/** Questions you got wrong, or have never seen, come up more often. */
export function weightOf(s: QuestionStats | undefined): number {
  if (!s || s.seen === 0) return 2;
  return 1 + 4 * (s.wrong / s.seen);
}

export interface QuizOptions { count: number; seed: number; groups?: readonly QuizGroup[]; stats?: QuizStats; only?: readonly string[] }

/** Picks `count` distinct questions, weighted toward weak ones, in a reproducible order. */
export function makeQuiz(opts: QuizOptions): Question[] {
  const rng = mulberry32(opts.seed);
  let pool = questionBank().filter((t) => (!opts.groups || opts.groups.includes(t.group)) && (!opts.only || opts.only.includes(t.id)));
  const chosen: QuestionTemplate[] = [];
  while (chosen.length < opts.count && pool.length) {
    const weights = pool.map((t) => weightOf(opts.stats?.[t.id]));
    let r = rng() * weights.reduce((s, w) => s + w, 0), i = 0;
    while (i < pool.length - 1 && r >= weights[i]) { r -= weights[i]; i++; }
    chosen.push(pool[i]);
    pool = pool.filter((_, j) => j !== i);
  }
  return chosen.map((t) => drawQuestion(t, rng));
}

export function recordAnswer(stats: QuizStats, id: string, right: boolean): QuizStats {
  const s = stats[id] ?? { seen: 0, wrong: 0 };
  return { ...stats, [id]: { seen: s.seen + 1, wrong: s.wrong + (right ? 0 : 1) } };
}

export function statsSummary(stats: QuizStats) {
  const bankIds = new Set(questionBank().map((t) => t.id));
  let seen = 0, answered = 0, wrong = 0;
  for (const [id, s] of Object.entries(stats)) {
    if (!bankIds.has(id)) continue;
    seen++; answered += s.seen; wrong += s.wrong;
  }
  const weakest = Object.entries(stats)
    .filter(([id, s]) => bankIds.has(id) && s.wrong > 0)
    .sort((a, b) => b[1].wrong / b[1].seen - a[1].wrong / a[1].seen || b[1].wrong - a[1].wrong)
    .slice(0, 5)
    .map(([id]) => questionBank().find((t) => t.id === id)!);
  return { total: bankIds.size, seen, answered, correctRate: answered ? (answered - wrong) / answered : null, weakest };
}
