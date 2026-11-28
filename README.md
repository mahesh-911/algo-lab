# Algorithm Laboratory

[![CI](https://github.com/mahesh-911/algo-lab/actions/workflows/ci.yml/badge.svg)](https://github.com/mahesh-911/algo-lab/actions/workflows/ci.yml)
[![Deploy](https://github.com/mahesh-911/algo-lab/actions/workflows/deploy.yml/badge.svg)](https://github.com/mahesh-911/algo-lab/actions/workflows/deploy.yml)

**Live: [mahesh-911.github.io/algo-lab](https://mahesh-911.github.io/algo-lab/)**, rebuilt and published on every merge to `main`.

Implement, run, step through, inspect and benchmark algorithms: sorting, graphs, dynamic programming, tree data structures, disjoint sets, divide and conquer and searching, see how a search engine puts those pieces together. Then revise for interviews with a complexity cheat sheet and a quiz built from it.

## Run it

    npm install
    npm run dev        # http://localhost:5173
    npm test           # 342 correctness tests
    npm run build      # typecheck + production build

Stack: Vite, React 18, TypeScript (strict), Canvas 2D, Web Worker, Vitest, fast-check. Nothing else.

## Pseudocode beside every algorithm

Every lab shows the algorithm's pseudocode next to the visualization, with the line the current
step came from highlighted as you step, play or scrub. **Hide** tucks it away in every lab at once
(the choice is saved), and **Show pseudocode** brings it back.

The highlight is exact, not guessed from the kind of step. Each algorithm declares its pseudocode
next to its code and marks the line before each operation:

```ts
const { code, L } = pseudo({
  _outer: 'for end ← n − 1 down to 1',   // "_" = context only, never carries a step
  cmp:    '  if a[i] > a[i + 1]',
  swap:   '    swap a[i], a[i + 1]',
});
…
ctx.line(L.cmp);
if (ctx.compare(i, i + 1) > 0) { ctx.line(L.swap); ctx.swap(i, i + 1); }
```

The recorder stores the current line with every step. When only counting or timing, `line()` is
an empty call, so benchmarks aren't affected. A test runs every algorithm on a spread of inputs
and checks both directions: every step comes from a step line, and every step line is reached.
Because of that, a forgotten `ctx.line(…)` fails the build: its line is never reached.

## Using your own numbers

Open the **Custom input** tab and paste numbers in any common format: `5 3 8 1`, `5,3,8,1`,
`[5, 3, 8, 1]`, or one per line (e.g. a column copied from Excel). Negatives, decimals and `1e3`
work. For big arrays use **Load from file…** (.txt/.csv/.json, up to 5,000,000 numbers).
Then pick "Custom" in the Input dropdown to visualize it, or "My custom input" in the Benchmark tab.

## Saved state

Your custom input, settings, playback position and benchmark results are saved in the
browser (IndexedDB) as you work, so a reload, a dev-server restart or a sleeping laptop loses
nothing. A benchmark interrupted by a reload can be resumed. "Clear saved data" in the header
wipes it. Data is per browser: Chrome and Edge each keep their own copy.

## Keyboard shortcuts

Every lab shares one set, and they act on the lab you're looking at. Press `?` to see them in the app.

| Key | Does |
| --- | --- |
| Space | Run / pause |
| → / ← | Step forward / back (hold Shift for 10 steps) |
| Home / End | Jump to the start / the end |
| ] / [ | Faster / slower |
| `/` | Search the cheat sheet |
| 1–4, Enter | Answer and continue in the quiz |

Shortcuts are off while you type in a field.

## Share a run

**Share link** in the header copies a link that reopens the current lab with the same settings,
input and step, in anyone's browser. The run is compressed into the part of the link after `#`,
so nothing is sent to a server. A very large custom input doesn't fit in a link; the app says so
and shares the settings without it.

## Graphs

Pick an algorithm under **Graph** in the sidebar: BFS, DFS, Dijkstra, topological sort (Kahn),
Prim and Kruskal. Generated graph types: random sparse/dense, grid, tree, DAG, directed with
cycles, disconnected, complete (all seeded). **Custom graph** takes one edge per line:

    A B 4        # undirected edge with weight 4 (tick "Directed edges" for A → B)
    B C          # no weight: counts as 1
    A -> D 2     # arrows and commas are fine too
    E            # isolated node

Algorithms that can't run on a graph say why (e.g. topological sort on an undirected graph,
Dijkstra with a negative weight). Visualization handles up to 2,000 nodes / 20,000 edges.
Graph benchmarks aren't built yet; the Benchmark tab covers sorting.

## Dynamic programming

Under **Dynamic programming**: Fibonacci by plain recursion (watch the ×count of repeated
calls) and memoized, longest common subsequence, edit distance, 0/1 knapsack and coin change.
The table fills cell by cell; looked-up cells and arrows show where each value comes from, and
the traceback path that builds the answer is highlighted. The inspector shows the recurrence
and, at the end, the answer (the LCS string, the edits, the chosen items, the coins, and
whether greedy would have done worse). Tables up to 100,000 cells; large ones draw as a heat map.

Custom input formats (Custom input tab), one per problem kind:

    fib:       20
    strings:   kitten           (two lines; LCS and edit distance share this input)
               sitting
    knapsack:  10               (capacity, then "weight value" per line)
               5 10
               4 40
    coins:     1 3 4            (coin values, then the amount)
               6

## Tree data structures

Binary search tree, AVL tree and B-tree (node size 3 to 31 keys), each with insert, search and
delete. Every structure runs a list of operations; when stepping slowly, nodes glide into their
new places, so rotations, splits, merges and borrows read as movement. AVL nodes show their
balance factor (red when a rotation is about to fix it). The inspector lists every operation with
its result; click one to jump to it. **Add and play** (bottom bar) appends operations like
`insert 42, delete 7` to the current workload and plays them. **Compare structures** runs the same
operations on all of them (B-trees at three node sizes) and tabulates height, node visits, worst
operation, rotations and splits. Try "Sorted inserts" to see a plain BST become a linked list.

Custom operations (Custom operations tab): `insert 5`, `delete 5`, `search 5`, or `+5 -5 ?5`, a bare
number to insert, and ranges like `insert 1..20`; separated by commas or new lines.

Tests replay thousands of random operation sequences and check, after every operation, that the
keys match a reference set, results are right, AVL balance holds and B-tree nodes are within size
limits with all leaves at one depth; and that every animation frame is a well-formed tree.

## Disjoint sets (union-find)

Four variants on the same operations: naive, union by rank, path compression, and both together.
Elements are drawn as a forest with arrows from each element to its parent. Step through a `find`
to watch path compression rewire the path straight to the root, or a `union` to see which root
goes under which. **Compare variants** runs one workload on all four (tallest tree, pointer hops,
worst operation, rewrites). "Chain, then repeated finds" is the naive version's worst case.

Operations: `union a b`, `find a`, `connected a b` (or `u`, `f`, `c`), plus `elements 20` to set the
count. Tests check, after every operation, that the sets match a simple reference, that ranks only
increase upward and height stays ≤ log₂ n with union by rank, and that a find leaves its whole path
pointing at the root.

## Divide and conquer

Three classics, each with its recursion tree, a picture of what one call works on, and a benchmark
that finds where the clever method actually starts to win.

- **Karatsuba multiplication**: three half-size products instead of four. The recursion tree shows
  every call as x × y and its result; the inspector shows the split (x₁, x₀, y₁, y₀) and z₂, z₀, z₁.
  Uneven numbers and all-nines inputs show the extra digit that x₁ + x₀ can carry.
- **Strassen matrix multiplication**: seven half-size products instead of eight. Switch between the
  current call's actual matrices (quadrants coloured) and the 7-way recursion tree, and choose
  where it stops recursing and multiplies directly.
- **Closest pair of points**: the dividing line, the strip of width 2δ, each distance checked and the
  best pair so far. A narrow-column input puts nearly every point in the strip, yet each point still
  checks at most 7 neighbours.

**Benchmark** times the uninstrumented versions in your browser (long multiplication vs Karatsuba
up to 2,048 digits; naive vs blocked vs Strassen up to 512×512; brute force vs divide and conquer
up to 5,000 points) and reports each crossover: the size from which one method keeps winning at
every larger size, by at least 10% for times. Expect honest results: in JavaScript, Strassen needs
fewer multiplications from 128×128 but only wins on time around 512×512, and Karatsuba all the way
down to single digits never beats long multiplication; with a cutoff it does.

The recursion-tree view is reusable: **Merge sort** and **Quick sort** in the Sorting lab get a
Bars / Recursion tree switch, rebuilt from the sub-arrays they work on. Building it found a real
quick sort inefficiency: a random pivot could be the last element, making Hoare partition return
without splitting; pivots now come from lo..hi − 1, with a test that no range is partitioned twice.

## Searching

**In a sorted array:** linear search, binary search, lower bound (first ≥ x) and upper bound
(first > x). Cells show the range still being searched, each probe, and the answer; large arrays
switch to bars with the target drawn as a line. "In the array" / "Not in it" pick a target, and
"Long runs of duplicates" shows why lower and upper bound differ from plain binary search.

**In text:** naive search, Knuth–Morris–Pratt, Boyer–Moore–Horspool and Rabin–Karp, finding every
occurrence (overlapping ones too). The pattern slides under the text with each comparison
coloured. KMP builds its prefix table step by step, then shows in blue the characters it already
knows match and never compares again. Horspool's shift table highlights the character that decided
each jump. Rabin–Karp shows the pattern and window hashes (base 256, mod 101, small enough that
spurious hits really happen).

**Compare algorithms** runs one input through all four. Each built-in input favours a different
one: naive search's worst case (`aaaa…`, pattern `aaaaaaab`) costs it n·m comparisons while KMP
stays under 2n; Horspool's worst case (pattern `baaaaaaa`) flips that around; on English text
Horspool reads fewer characters than the text has. Paste your own text in **Custom text**.

Tests check every algorithm against a reference (all occurrences, overlapping included) on random
two-letter texts, that KMP never compares more than 2n times, that the prefix table matches its
definition, that the comparison counts hit the textbook worst cases exactly, and that binary search
variants stay within ⌈log₂(n + 1)⌉ comparisons with the answer always inside the live range.

## How a search engine works

A mini search engine over 16 short, linked pages about this lab's own topics. The pages are
editable: change them, add your own, and everything is rebuilt. These are the core ideas, not a
real engine; the views say what real ones add.

- **Try the search engine**: a search box with trie autocomplete (<kbd>Tab</kbd> accepts),
  "did you mean" typo fixes, ranked results with highlighted snippets, and a "why?" breakdown of
  each score. A strip shows what happened to your query; each stage opens its own view.
- **1 · Inverted index**: step through every word of every page: stop words skipped, words stemmed
  into terms, posting lists growing.
- **2 · Posting-list intersection**: the two-pointer merge, shortest list first, stopping early
  when the result is empty.
- **3 · BM25 ranking**: per-term counts, rarity (idf) and contributions for every matching page,
  with k1 and b sliders and a chart of how repeats saturate.
- **4 · PageRank**: power iteration on the link graph (drawn by the graph lab's view), with ranks
  as percentages and a damping slider.
- **5 · Autocomplete (trie)**: the trie drawn by the tree lab's view, with the typed path and the
  most frequent completions.
- **6 · Typo tolerance**: nearby terms within 1–2 edits, how many were skipped by the length
  bound, and the edit-distance table from the DP lab with the cheapest path.

Tests check posting lists against brute-force counts, that replaying the build log rebuilds the
index, intersection against set intersection (shortest first, bounded cost), BM25 against the
formula by hand, PageRank (sums to 1, converges, known graphs), trie completions against a
brute-force filter, that length pruning never loses a typo candidate, and the whole pipeline.

## Interview prep: cheat sheet and quiz

**Complexity cheat sheet.** Best, average and worst time and extra space for 48 data structures and
algorithms (data structures, sorting, searching, graphs, DP), colour-coded so slow costs stand out.
Search with <kbd>/</kbd> (`stable` finds the stable sorts), filter by group, and click a row for:

- when to use it, and the trap interviewers like to ask about;
- **Open in the lab** for anything the lab implements;
- **Measure growth**: runs the lab's counting mode at 4–5 growing sizes and fits the counts to
  O(1), O(log n), O(n), O(n log n), O(n²), O(n³) or O(φⁿ). Insertion sort measures as O(n²) on random
  input and O(n) on sorted input; a BST measures O(n) per insert on sorted keys and O(log n) on random
  ones. Where a measurement differs from the sheet, it says why (Dijkstra measures as linear because
  the lab doesn't count the heap's internal sift steps).

**Quiz.** About 140 questions: generated from the cheat sheet (so they can never disagree with it)
plus 26 concept questions with explanations (master theorem, amortized vs average, why Dijkstra
fails on negative edges…). Multiple choice (keys <kbd>1</kbd>–<kbd>4</kbd>, <kbd>Enter</kbd>) or
flashcards (<kbd>Space</kbd> to flip). Questions you miss come up more often, and progress is saved
in the browser. Wrong answers are always the same "shape" as the right one, and equivalent bounds
(O(E log V) and O(E log E)) are never offered against each other.

## How it fits together

    algorithm(ctx) ──emits──▶ Step stream ──▶ Runner mode
                                              ├─ trace: packed StepTape (≤3M steps) + checkpoints,
                                              │         built in viz/trace.worker → Timeline → renderer
                                              ├─ count: stream into Metrics, store nothing (benchmarks)
                                              └─ time:  no instrumentation (createRawCtx)

- **Algorithms** (`src/algorithms/sorting/*`) are pure functions `<T>(ctx: SortCtx<T>) => void`.
  They touch data only through `ctx.compare / compareTo / compareValues / swap / set / get / key`,
  so every operation is recorded and metrics can't drift from what actually happened.
- **Metrics** (`core/Metrics.ts`) are computed only from the step stream.
- **StepTape** (`core/StepTape.ts`) stores steps in typed arrays (~17 bytes/step) so a trace can be
  transferred from the worker without copying.
- **Timeline** (`core/Timeline.ts`) gives O(interval) random access to any step via adaptive
  checkpoints (≈4M elements max), built in the worker. Powers Back, scrubbing, and resume.
- **Renderer** (`viz/Renderer.ts`) is an interface. `ArrayRenderer` downsamples to one column
  per pixel when N > width.
- **Benchmarks** run in `bench/worker.ts`: one streaming count run + R untraced timing runs
  (median). Quadratic sorts are skipped above `maxBenchN` (10k), and any cell that exceeds
  300M steps is stopped and labelled (this caught middle-pivot quick sort's O(n²) case).
- **Determinism**: every input comes from `generateInput(generatorId, n, seed)` (mulberry32).

## Adding a sorting algorithm

1. Create `src/algorithms/sorting/foo.ts` exporting a `SortAlgorithm`.
2. Add it to `SORTING_ALGORITHMS` in `index.ts`.
3. Give it `pseudocode` (see "Pseudocode beside every algorithm") and call `ctx.line(L.…)` before
   each operation.
4. `npm test` — it's automatically tested against every generator, property tests,
   replay consistency, aux accounting, stability (if `stable: true`), and pseudocode coverage.

## The generic engine (graphs and DP)

`core/engine/` is domain-agnostic. A run's state is a set of named `Float64Array`s; every step
is an **event** (kind + a few numbers, for display and metrics) plus the exact **writes** it made
to state. `Recorder` holds live state and records; `EventTimeline` gives checkpointed random
access; counters come from event kinds only. Sorting still uses its older, specialised
`StepTape` (it works and is tested); it can move onto the engine when helper arrays get drawn.

Adding a domain (e.g. divide and conquer next):

1. Define its state arrays and event kinds (see `core/graph/types.ts`, `core/dp/types.ts`, `core/tree/types.ts`).
2. Write a context that performs + records every mutation (see `GraphContext.ts`, `DPContext.ts`, `BTreeContext.ts`).
   Make each structural change a single event, so every replay frame is valid.
3. Algorithms are pure functions over that context, plus a `summarize` for the result panel.
4. A trace job + worker (see `viz/graph/`), a `Renderer` for its frames, and a lab component
   (see `ui/graph/GraphLab.tsx`); add the category to `core/registry.ts` and `App.tsx`.

Graph correctness tests compare each algorithm with an independent reference implementation
on hundreds of random graphs (Bellman-Ford for Dijkstra, an O(V²) Prim for both MSTs, etc.).

## Known limits (by design, for now)

- Visualization is capped at 3M steps. Bubble sort on reversed input hits that around N≈1,700.
- "Time" for tiny N is dominated by JIT warm-up; trust the benchmark medians, not single runs.
- Aux space counts declared buffers only, not the recursion stack.
- Counting sort refuses key ranges over 10M; counting/radix need integer keys.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the branch and pull request workflow, and [CHANGELOG.md](CHANGELOG.md) for what changed in each version.
