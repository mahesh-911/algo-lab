import type { Category } from '../persist/labState';

/**
 * Curated complexity reference. One source for the cheat sheet, the quiz and the
 * growth measurements. Costs are Big-O; `worst` is given only when it differs.
 */

export type Group = 'Data structures' | 'Sorting' | 'Searching' | 'Graphs' | 'Dynamic programming' | 'Divide and conquer';
export const GROUPS: Group[] = ['Data structures', 'Sorting', 'Searching', 'Graphs', 'Dynamic programming', 'Divide and conquer'];

export interface LabLink { category: Category; id: string }

export interface OpCost {
  op: string;       // e.g. "Search", "Insert at end"
  cost: string;     // typical / average
  worst?: string;   // only when different
  amortized?: boolean;
}

interface Base {
  id: string;
  name: string;
  group: Group;
  space: string;
  when: string;     // when to use it, one or two sentences
  gotcha: string;   // the interview trap
  lab?: LabLink;
}

export interface DSEntry extends Base { kind: 'ds'; ops: OpCost[] }
export interface AlgoEntry extends Base { kind: 'algo'; best: string; avg: string; worst: string; stable?: boolean; inPlace?: boolean }
export type Entry = DSEntry | AlgoEntry;

const ds = (e: Omit<DSEntry, 'kind' | 'group'>): DSEntry => ({ kind: 'ds', group: 'Data structures', ...e });
const algo = (group: Group, e: Omit<AlgoEntry, 'kind' | 'group'>): AlgoEntry => ({ kind: 'algo', group, ...e });

export const ENTRIES: Entry[] = [
  // ---------------- Data structures ----------------
  ds({
    id: 'array', name: 'Array', space: 'O(n)',
    ops: [{ op: 'Access by index', cost: 'O(1)' }, { op: 'Search', cost: 'O(n)' }, { op: 'Insert in the middle', cost: 'O(n)' }, { op: 'Delete from the middle', cost: 'O(n)' }],
    when: 'Fixed-size data you index by position; the fastest structure to scan thanks to contiguous memory.',
    gotcha: 'Inserting or deleting anywhere but the end shifts every later element: O(n).',
  }),
  ds({
    id: 'dynamic-array', name: 'Dynamic array', space: 'O(n)',
    ops: [{ op: 'Access by index', cost: 'O(1)' }, { op: 'Search', cost: 'O(n)' }, { op: 'Insert at end', cost: 'O(1)', worst: 'O(n)', amortized: true }, { op: 'Delete from the middle', cost: 'O(n)' }],
    when: 'The default list (ArrayList, Python list, C++ vector) when you mostly append and index.',
    gotcha: 'Append is O(1) amortized, not always: a resize copies all n elements. Doubling keeps the total over n appends at O(n).',
  }),
  ds({
    id: 'linked-list', name: 'Linked list (singly)', space: 'O(n)',
    ops: [{ op: 'Access by index', cost: 'O(n)' }, { op: 'Search', cost: 'O(n)' }, { op: 'Insert at head', cost: 'O(1)' }, { op: 'Delete after a known node', cost: 'O(1)' }],
    when: 'Frequent inserts and removals at known positions, such as LRU caches (doubly linked, with a hash map).',
    gotcha: 'O(1) insert and delete assume you already hold the node; finding it is O(n). Poor cache locality makes it slower than arrays in practice.',
  }),
  ds({
    id: 'stack', name: 'Stack', space: 'O(n)',
    ops: [{ op: 'Push', cost: 'O(1)' }, { op: 'Pop', cost: 'O(1)' }, { op: 'Peek', cost: 'O(1)' }, { op: 'Search', cost: 'O(n)' }],
    when: 'Last in, first out: undo, parsing and bracket matching, DFS, monotonic-stack problems.',
    gotcha: 'A minimum in O(1) needs a second stack of running minimums.',
  }),
  ds({
    id: 'queue', name: 'Queue / deque', space: 'O(n)',
    ops: [{ op: 'Enqueue', cost: 'O(1)' }, { op: 'Dequeue', cost: 'O(1)' }, { op: 'Peek', cost: 'O(1)' }, { op: 'Search', cost: 'O(n)' }],
    when: 'First in, first out: BFS, scheduling, buffers. A deque adds O(1) at both ends (sliding-window maximum).',
    gotcha: 'Removing from the front of a plain array is O(n); use a deque or circular buffer. Two stacks make a queue with O(1) amortized operations.',
  }),
  ds({
    id: 'hash-table', name: 'Hash table', space: 'O(n)',
    ops: [{ op: 'Search', cost: 'O(1)', worst: 'O(n)' }, { op: 'Insert', cost: 'O(1)', worst: 'O(n)' }, { op: 'Delete', cost: 'O(1)', worst: 'O(n)' }],
    when: 'Lookups by key when order doesn’t matter: counting, de-duplication, caches, two-sum.',
    gotcha: 'O(1) is average. With many collisions (a bad hash or adversarial keys) operations degrade to O(n). No ordering or range queries.',
  }),
  ds({
    id: 'bst', name: 'Binary search tree (unbalanced)', space: 'O(n)', lab: { category: 'trees', id: 'bst' },
    ops: [{ op: 'Search', cost: 'O(log n)', worst: 'O(n)' }, { op: 'Insert', cost: 'O(log n)', worst: 'O(n)' }, { op: 'Delete', cost: 'O(log n)', worst: 'O(n)' }],
    when: 'Mostly a teaching structure; in production use a self-balancing tree.',
    gotcha: 'Sorted insertions turn it into a linked list: height n, O(n) per operation.',
  }),
  ds({
    id: 'avl', name: 'AVL tree', space: 'O(n)', lab: { category: 'trees', id: 'avl' },
    ops: [{ op: 'Search', cost: 'O(log n)' }, { op: 'Insert', cost: 'O(log n)' }, { op: 'Delete', cost: 'O(log n)' }],
    when: 'Ordered data with many lookups: strict balance (height ≤ 1.44 log n) makes searches slightly faster than red-black.',
    gotcha: 'Updates can need rotations all the way up the path on delete; red-black trees rotate less.',
  }),
  ds({
    id: 'red-black', name: 'Red-black tree', space: 'O(n)',
    ops: [{ op: 'Search', cost: 'O(log n)' }, { op: 'Insert', cost: 'O(log n)' }, { op: 'Delete', cost: 'O(log n)' }],
    when: 'The usual library ordered map/set (Java TreeMap, C++ std::map): sorted iteration, floor/ceiling, range queries.',
    gotcha: 'Height can reach 2 log(n + 1), but an insert needs at most 2 rotations and a delete at most 3.',
  }),
  ds({
    id: 'btree', name: 'B-tree / B+ tree', space: 'O(n)', lab: { category: 'trees', id: 'btree' },
    ops: [{ op: 'Search', cost: 'O(log n)' }, { op: 'Insert', cost: 'O(log n)' }, { op: 'Delete', cost: 'O(log n)' }],
    when: 'Data on disk or SSD: database indexes and file systems. Each node is one page, so height (and disk reads) stays tiny.',
    gotcha: 'Same Big-O as a binary tree; the win is the base of the log. With t keys per node a lookup reads about log_t n nodes.',
  }),
  ds({
    id: 'binary-heap', name: 'Binary heap (priority queue)', space: 'O(n)',
    ops: [{ op: 'Find min', cost: 'O(1)' }, { op: 'Insert', cost: 'O(log n)' }, { op: 'Extract min', cost: 'O(log n)' }, { op: 'Build from n items', cost: 'O(n)' }, { op: 'Search', cost: 'O(n)' }],
    when: 'Repeatedly taking the smallest or largest: Dijkstra, Prim, schedulers, top-k, merging k sorted lists.',
    gotcha: 'Building a heap from n items is O(n), not O(n log n). Searching for an arbitrary value is O(n).',
  }),
  ds({
    id: 'trie', name: 'Trie (prefix tree)', space: 'O(total characters)', lab: { category: 'engine', id: 'autocomplete' },
    ops: [{ op: 'Search a word', cost: 'O(L)' }, { op: 'Insert a word', cost: 'O(L)' }, { op: 'All words with a prefix', cost: 'O(L + matches)' }],
    when: 'Prefix queries: autocomplete, spell checking, word games, IP routing.',
    gotcha: 'Cost depends on word length L, not on how many words are stored. Memory heavy: one child pointer per character per node.',
  }),
  ds({
    id: 'union-find', name: 'Union-find (disjoint sets)', space: 'O(n)', lab: { category: 'dsu', id: 'dsu-both' },
    ops: [{ op: 'Find', cost: 'O(α(n))', amortized: true }, { op: 'Union', cost: 'O(α(n))', amortized: true }],
    when: 'Groups that only merge: Kruskal’s MST, connected components, cycle detection in undirected graphs.',
    gotcha: 'Near-constant time needs BOTH union by rank and path compression; with neither, a find can be O(n). It can’t split groups.',
  }),
  ds({
    id: 'segment-tree', name: 'Segment tree', space: 'O(n)',
    ops: [{ op: 'Build', cost: 'O(n)' }, { op: 'Range query (sum/min/max)', cost: 'O(log n)' }, { op: 'Point update', cost: 'O(log n)' }],
    when: 'Many range queries mixed with updates on an array.',
    gotcha: 'Stored in an array of about 4n slots. Range updates need lazy propagation to stay O(log n).',
  }),
  ds({
    id: 'fenwick', name: 'Fenwick tree (binary indexed tree)', space: 'O(n)',
    ops: [{ op: 'Prefix sum', cost: 'O(log n)' }, { op: 'Point update', cost: 'O(log n)' }],
    when: 'Prefix sums with updates: simpler and smaller than a segment tree when you only need sums.',
    gotcha: 'Handles prefix-style queries (sums); min/max over arbitrary ranges needs a segment tree.',
  }),
  ds({
    id: 'adj-list', name: 'Graph: adjacency list', space: 'O(V + E)',
    ops: [{ op: 'Check edge u→v', cost: 'O(degree of u)' }, { op: 'Visit all neighbours', cost: 'O(degree)' }, { op: 'Add edge', cost: 'O(1)' }],
    when: 'The default for sparse graphs (most real ones); BFS and DFS run in O(V + E).',
    gotcha: 'Checking a single edge isn’t O(1) unless neighbours are stored in a hash set.',
  }),
  ds({
    id: 'adj-matrix', name: 'Graph: adjacency matrix', space: 'O(V²)',
    ops: [{ op: 'Check edge u→v', cost: 'O(1)' }, { op: 'Visit all neighbours', cost: 'O(V)' }, { op: 'Add edge', cost: 'O(1)' }],
    when: 'Dense graphs, constant-time edge checks, and Floyd–Warshall.',
    gotcha: 'O(V²) memory even when there are few edges, and BFS/DFS become O(V²).',
  }),

  // ---------------- Sorting ----------------
  algo('Sorting', {
    id: 'bubble-sort', name: 'Bubble sort', best: 'O(n)', avg: 'O(n²)', worst: 'O(n²)', space: 'O(1)', stable: true, inPlace: true,
    lab: { category: 'sorting', id: 'bubble' },
    when: 'Teaching only; insertion sort is better at everything bubble sort does.',
    gotcha: 'O(n) best case only with the early exit (stop when a pass makes no swaps).',
  }),
  algo('Sorting', {
    id: 'insertion-sort', name: 'Insertion sort', best: 'O(n)', avg: 'O(n²)', worst: 'O(n²)', space: 'O(1)', stable: true, inPlace: true,
    lab: { category: 'sorting', id: 'insertion' },
    when: 'Small arrays (under ~16–32 items) and nearly sorted data; used inside Timsort and introsort.',
    gotcha: 'Runs in O(n + inversions), so it is nearly linear on almost-sorted input.',
  }),
  algo('Sorting', {
    id: 'selection-sort', name: 'Selection sort', best: 'O(n²)', avg: 'O(n²)', worst: 'O(n²)', space: 'O(1)', stable: false, inPlace: true,
    lab: { category: 'sorting', id: 'selection' },
    when: 'When writes are expensive: it does at most n − 1 swaps.',
    gotcha: 'No best case: always O(n²) comparisons, even on sorted input. The usual array version isn’t stable.',
  }),
  algo('Sorting', {
    id: 'merge-sort', name: 'Merge sort', best: 'O(n log n)', avg: 'O(n log n)', worst: 'O(n log n)', space: 'O(n)', stable: true, inPlace: false,
    lab: { category: 'sorting', id: 'merge' },
    when: 'You need stability or a guaranteed O(n log n); linked lists; data too big for memory (external sorting).',
    gotcha: 'Needs O(n) extra memory for arrays (only O(log n) for linked lists).',
  }),
  algo('Sorting', {
    id: 'quick-sort', name: 'Quick sort', best: 'O(n log n)', avg: 'O(n log n)', worst: 'O(n²)', space: 'O(log n)', stable: false, inPlace: true,
    lab: { category: 'sorting', id: 'quick' },
    when: 'General-purpose in-memory sorting: fastest in practice thanks to cache-friendly partitioning.',
    gotcha: 'O(n²) when pivots are consistently bad (e.g. first-element pivot on sorted input). Random pivots make it unlikely; introsort makes it impossible.',
  }),
  algo('Sorting', {
    id: 'heap-sort', name: 'Heap sort', best: 'O(n log n)', avg: 'O(n log n)', worst: 'O(n log n)', space: 'O(1)', stable: false, inPlace: true,
    lab: { category: 'sorting', id: 'heap' },
    when: 'Guaranteed O(n log n) with O(1) extra memory; the fallback inside introsort.',
    gotcha: 'Usually slower than quick sort in practice (poor cache locality) and not stable.',
  }),
  algo('Sorting', {
    id: 'shell-sort', name: 'Shell sort', best: 'O(n log n)', avg: 'about O(n^1.3) in practice', worst: 'O(n^1.5) with Knuth’s gaps', space: 'O(1)', stable: false, inPlace: true,
    lab: { category: 'sorting', id: 'shell' },
    when: 'Small embedded systems: short code, no recursion, decent speed.',
    gotcha: 'Its complexity depends on the gap sequence; for the best-known sequences it isn’t even proven.',
  }),
  algo('Sorting', {
    id: 'counting-sort', name: 'Counting sort', best: 'O(n + k)', avg: 'O(n + k)', worst: 'O(n + k)', space: 'O(n + k)', stable: true, inPlace: false,
    lab: { category: 'sorting', id: 'counting' },
    when: 'Integer keys from a small range k, such as ages or grades.',
    gotcha: 'Not a comparison sort, so the n log n lower bound doesn’t apply, but k huge (e.g. 32-bit keys) makes it useless.',
  }),
  algo('Sorting', {
    id: 'radix-sort', name: 'Radix sort (LSD)', best: 'O(d(n + b))', avg: 'O(d(n + b))', worst: 'O(d(n + b))', space: 'O(n + b)', stable: true, inPlace: false,
    lab: { category: 'sorting', id: 'radix' },
    when: 'Many fixed-width integer or string keys.',
    gotcha: 'Each digit pass must be stable (usually counting sort), or earlier digits get scrambled.',
  }),
  algo('Sorting', {
    id: 'timsort', name: 'Timsort', best: 'O(n)', avg: 'O(n log n)', worst: 'O(n log n)', space: 'O(n)', stable: true, inPlace: false,
    when: 'What Python’s sort and Java’s object sort use: excellent on real data, which often has sorted runs.',
    gotcha: 'Hybrid of merge sort and insertion sort; O(n) on already sorted input.',
  }),

  // ---------------- Searching ----------------
  algo('Searching', {
    id: 'linear-search', name: 'Linear search', best: 'O(1)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)',
    lab: { category: 'search', id: 'linear' },
    when: 'Unsorted data, or tiny arrays where it beats binary search.',
    gotcha: 'Sorting first just to binary search once costs O(n log n), more than one linear scan.',
  }),
  algo('Searching', {
    id: 'binary-search', name: 'Binary search', best: 'O(1)', avg: 'O(log n)', worst: 'O(log n)', space: 'O(1)',
    lab: { category: 'search', id: 'binary' },
    when: 'Sorted, random-access data; also “binary search on the answer” when a yes/no test flips once.',
    gotcha: 'Use lo + (hi − lo) / 2 to avoid overflow. Useless on linked lists: reaching the middle is already O(n).',
  }),
  algo('Searching', {
    id: 'quickselect', name: 'Quickselect (k-th smallest)', best: 'O(n)', avg: 'O(n)', worst: 'O(n²)', space: 'O(1)',
    when: 'The k-th smallest or the median once, without sorting everything.',
    gotcha: 'Average O(n), not O(n log n): it recurses into one side only. Median of medians guarantees O(n).',
  }),
  algo('Searching', {
    id: 'naive-string', name: 'Naive string search', best: 'O(n)', avg: 'O(n)', worst: 'O(n \u00b7 m)', space: 'O(1)',
    lab: { category: 'search', id: 'naive' },
    when: 'Short patterns in ordinary text, where mismatches come almost immediately; what many standard library find() calls do.',
    gotcha: 'Repetitive input like aaaa\u2026a with pattern aaab makes every alignment compare m characters: O(n \u00b7 m).',
  }),
  algo('Searching', {
    id: 'kmp', name: 'KMP string search', best: 'O(n + m)', avg: 'O(n + m)', worst: 'O(n + m)', space: 'O(m)',
    lab: { category: 'search', id: 'kmp' },
    when: 'Finding a pattern of length m in a text of length n with a guaranteed linear bound.',
    gotcha: 'The prefix (failure) table lets it never move backwards in the text.',
  }),
  algo('Searching', {
    id: 'rabin-karp', name: 'Rabin–Karp', best: 'O(n + m)', avg: 'O(n + m)', worst: 'O(n · m)', space: 'O(1)',
    when: 'Searching many patterns at once, or plagiarism detection, using a rolling hash.',
    gotcha: 'Hash collisions force character checks; many collisions push it to O(n · m).',
  }),

  algo('Searching', {
    id: 'horspool', name: 'Boyer\u2013Moore\u2013Horspool', best: 'O(n / m)', avg: 'O(n)', worst: 'O(n \u00b7 m)', space: 'O(alphabet)',
    lab: { category: 'search', id: 'horspool' },
    when: 'Long patterns over a large alphabet, like searching English text in an editor (grep uses the Boyer\u2013Moore family).',
    gotcha: 'It compares right to left and can skip m characters at a time, so it often reads only a fraction of the text. Full Boyer\u2013Moore adds a good-suffix rule that makes the worst case linear.',
  }),

  // ---------------- Graphs ----------------
  algo('Graphs', {
    id: 'bfs', name: 'Breadth-first search', best: 'O(V + E)', avg: 'O(V + E)', worst: 'O(V + E)', space: 'O(V)',
    lab: { category: 'graph', id: 'bfs' },
    when: 'Shortest paths by number of edges, level order, anything “fewest steps”.',
    gotcha: 'Only correct for unweighted (or equal-weight) shortest paths.',
  }),
  algo('Graphs', {
    id: 'dfs', name: 'Depth-first search', best: 'O(V + E)', avg: 'O(V + E)', worst: 'O(V + E)', space: 'O(V)',
    lab: { category: 'graph', id: 'dfs' },
    when: 'Cycle detection, topological order, connected components, backtracking.',
    gotcha: 'Recursive DFS can overflow the call stack on deep graphs; use an explicit stack.',
  }),
  algo('Graphs', {
    id: 'dijkstra', name: 'Dijkstra (binary heap)', best: 'O((V + E) log V)', avg: 'O((V + E) log V)', worst: 'O((V + E) log V)', space: 'O(V)',
    lab: { category: 'graph', id: 'dijkstra' },
    when: 'Shortest paths from one source with non-negative weights.',
    gotcha: 'Wrong with negative edges: it finalizes vertices too early. Use Bellman–Ford there.',
  }),
  algo('Graphs', {
    id: 'bellman-ford', name: 'Bellman–Ford', best: 'O(V · E)', avg: 'O(V · E)', worst: 'O(V · E)', space: 'O(V)',
    when: 'Single-source shortest paths with negative edges; detects negative cycles.',
    gotcha: 'If an edge can still be relaxed after V − 1 rounds, there is a negative cycle.',
  }),
  algo('Graphs', {
    id: 'floyd-warshall', name: 'Floyd–Warshall', best: 'O(V³)', avg: 'O(V³)', worst: 'O(V³)', space: 'O(V²)',
    when: 'All-pairs shortest paths on small or dense graphs.',
    gotcha: 'The intermediate-vertex loop must be the outermost loop.',
  }),
  algo('Graphs', {
    id: 'topo-sort', name: 'Topological sort', best: 'O(V + E)', avg: 'O(V + E)', worst: 'O(V + E)', space: 'O(V)',
    lab: { category: 'graph', id: 'topo' },
    when: 'Ordering tasks with dependencies: build systems, course schedules.',
    gotcha: 'Only exists for a DAG; Kahn’s algorithm stalls with nodes left over when there is a cycle.',
  }),
  algo('Graphs', {
    id: 'prim', name: 'Prim (binary heap)', best: 'O(E log V)', avg: 'O(E log V)', worst: 'O(E log V)', space: 'O(V + E)',
    lab: { category: 'graph', id: 'prim' },
    when: 'Minimum spanning tree of a connected, dense graph.',
    gotcha: 'Grows one tree, so on a disconnected graph it only spans the start’s component.',
  }),
  algo('Graphs', {
    id: 'kruskal', name: 'Kruskal', best: 'O(E log E)', avg: 'O(E log E)', worst: 'O(E log E)', space: 'O(V + E)',
    lab: { category: 'graph', id: 'kruskal' },
    when: 'Minimum spanning tree (or forest) of a sparse graph.',
    gotcha: 'The cost is mostly sorting the edges; union-find makes the cycle checks near-constant.',
  }),

  // ---------------- Dynamic programming ----------------
  algo('Dynamic programming', {
    id: 'fib-naive', name: 'Fibonacci, plain recursion', best: 'O(φⁿ)', avg: 'O(φⁿ)', worst: 'O(φⁿ)', space: 'O(n)',
    lab: { category: 'dp', id: 'fib-naive' },
    when: 'Never in practice: the classic example of why DP exists (φ ≈ 1.618).',
    gotcha: 'Exponential because the same subproblems are recomputed; space is only the O(n) recursion depth.',
  }),
  algo('Dynamic programming', {
    id: 'fib-memo', name: 'Fibonacci, memoized', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(n)',
    lab: { category: 'dp', id: 'fib-memo' },
    when: 'Any recursion with repeated subproblems: cache each result the first time.',
    gotcha: 'Bottom-up with the last two values brings space down to O(1).',
  }),
  algo('Dynamic programming', {
    id: 'lcs', name: 'Longest common subsequence', best: 'O(m · n)', avg: 'O(m · n)', worst: 'O(m · n)', space: 'O(m · n)',
    lab: { category: 'dp', id: 'lcs' },
    when: 'Diff tools, DNA alignment, comparing versions.',
    gotcha: 'The length alone needs only two rows, O(min(m, n)) space; recovering the subsequence needs the table (or Hirschberg’s algorithm).',
  }),
  algo('Dynamic programming', {
    id: 'edit-distance', name: 'Edit distance', best: 'O(m · n)', avg: 'O(m · n)', worst: 'O(m · n)', space: 'O(m · n)',
    lab: { category: 'dp', id: 'edit' },
    when: 'Spell checking, fuzzy search, measuring how different two strings are.',
    gotcha: 'Mismatch cell = 1 + min(substitute ↖, delete ↑, insert ←); the base row and column are 0..n and 0..m, not zeros.',
  }),
  algo('Dynamic programming', {
    id: 'knapsack', name: '0/1 knapsack', best: 'O(n · W)', avg: 'O(n · W)', worst: 'O(n · W)', space: 'O(n · W)',
    lab: { category: 'dp', id: 'knapsack' },
    when: 'Choosing items under a budget or weight limit when each item is all-or-nothing.',
    gotcha: 'Pseudo-polynomial: W is a number, not an input length, so the problem is still NP-hard. One row (O(W)) works if capacity loops downward.',
  }),
  algo('Dynamic programming', {
    id: 'coin-change', name: 'Coin change (fewest coins)', best: 'O(A · c)', avg: 'O(A · c)', worst: 'O(A · c)', space: 'O(A)',
    lab: { category: 'dp', id: 'coins' },
    when: 'Fewest items that add up to a target, with unlimited supply of each.',
    gotcha: 'Greedy (biggest coin first) fails for coins like 1, 3, 4 and amount 6: greedy uses 3 coins, the optimum is 2.',
  }),

  // ---------------- Divide and conquer ----------------
  algo('Divide and conquer', {
    id: 'karatsuba', name: 'Karatsuba multiplication', best: 'O(n^1.585)', avg: 'O(n^1.585)', worst: 'O(n^1.585)', space: 'O(n)',
    lab: { category: 'dc', id: 'karatsuba' },
    when: 'Multiplying very large integers (cryptography, arbitrary-precision libraries), above a cutoff of a few dozen machine words.',
    gotcha: 'Three half-size products instead of four: T(n) = 3T(n/2) + O(n) gives n^log₂3. Below the cutoff, long multiplication is faster in practice.',
  }),
  algo('Divide and conquer', {
    id: 'strassen', name: 'Strassen matrix multiplication', best: 'O(n^2.807)', avg: 'O(n^2.807)', worst: 'O(n^2.807)', space: 'O(n²)',
    lab: { category: 'dc', id: 'strassen' },
    when: 'Very large dense matrices where multiplications dominate; rarely used in practice because of its overhead and weaker numerical stability.',
    gotcha: 'Seven half-size products instead of eight: T(n) = 7T(n/2) + O(n²) gives n^log₂7. It needs 18 matrix additions per level instead of 4.',
  }),
  algo('Divide and conquer', {
    id: 'closest-pair', name: 'Closest pair of points', best: 'O(n log n)', avg: 'O(n log n)', worst: 'O(n log n)', space: 'O(n)',
    lab: { category: 'dc', id: 'closest-pair' },
    when: 'Nearest neighbours in the plane, collision checks, clustering seeds.',
    gotcha: 'Each strip point only needs checking against at most 7 points above it (sorted by y): that bound keeps the combine step linear.',
  }),
];

export const entryById = (id: string): Entry | undefined => ENTRIES.find((e) => e.id === id);
