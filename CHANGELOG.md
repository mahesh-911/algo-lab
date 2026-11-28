# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/). Versions are tags on `main`.

## [Unreleased]

### Added
- Project workflow: CI on every pull request, pull request and issue templates, contribution guide.
- Disjoint sets (union-find): naive, union by rank, path compression, and both; animated forest,
  compare tab, custom operations (#2).
- Interview prep: a searchable complexity cheat sheet with "measure growth" experiments that run the
  lab's own algorithms, and a quiz (multiple choice and flashcards) generated from the same data,
  weighted toward questions you miss (#3).
- Searching: linear and binary search, lower and upper bound; naive, KMP, Boyer–Moore–Horspool and
  Rabin–Karp text search with step-by-step comparisons, KMP's prefix table, Horspool's shift table,
  rolling hashes, a compare tab and worst-case inputs for each (#4). The cheat sheet links to them
  and measures their growth.
- How a search engine works: a mini engine over editable, linked pages, with an inverted index,
  posting-list intersection, BM25, PageRank (graph view), trie autocomplete (tree view) and typo
  tolerance (DP table), each stage stepped through in its own view (#5).
- Pseudocode beside the visualization in every lab, with the exact line of the current step
  highlighted. Algorithms mark their own lines, and a test checks that every step maps to a line and
  every line is reached (#6).
- Divide and conquer: Karatsuba, Strassen and closest pair, each with a recursion tree, a picture of
  the current call, pseudocode and an in-browser benchmark that reports crossover sizes. Merge and
  quick sort gain a recursion-tree view. Cheat sheet, growth measurements and quiz cover them (#9).
- UI polish: keyboard shortcuts in every lab (Space, arrows, Shift+arrows, Home/End, `[` `]`,
  `?` for help); **Share link** encodes the current lab, settings, input and step in the URL;
  a sidebar with collapsible sections and a filter; a phone layout with a slide-out menu; a logo,
  favicon and page metadata (#13).
- Deployed to GitHub Pages on every merge to `main`; live link in the README (#14).

### Fixed

- Quick sort (random pivot) could pick the last element as pivot, so a partition made no progress
  and the same range was partitioned again. Pivots now come from lo..hi − 1.

### Changed
- The tree view takes any scene builder, so forests and trees share the animation code.

### Fixed
- Inspector values were squeezed into a one-letter-wide column when a counter name was long.

## [0.4.0] — tree data structures (`v0.4-trees`)

### Added
- Binary search tree, AVL tree and B-tree (node size 3–31 keys) with insert, search and delete.
- Animated steps: rotations, splits, merges and borrows glide into place when stepping slowly.
- Compare tab: the same operations on every structure (height, node visits, worst operation, rotations, splits).
- Add-and-play operations, custom operation lists, clickable operation list with results.

### Fixed
- Speed selector showed the wrong value for default speeds 2 and 10.

## [0.3.0] — dynamic programming (`v0.3-dp`)

### Added
- Fibonacci (plain recursion and memoized), LCS, edit distance, 0/1 knapsack, coin change.
- Table view with dependency arrows, traceback path, heat map for large tables; recurrence in the inspector.

## [0.2.0] — graphs

### Added
- Generic event engine (events + state writes, checkpointed timeline) shared by graphs, DP and trees.
- BFS, DFS, Dijkstra, topological sort, Prim, Kruskal; generated and custom graphs.

### Fixed
- Recorder dropped write offsets after ~512 events on large graphs.

## [0.1.0] — sorting MVP

### Added
- Ten sorting algorithms, step-by-step visualization, benchmarks in a Web Worker, custom input,
  saved state across reloads.

### Fixed
- Quick sort's O(n²) case on organ-pipe input (random pivot; middle-pivot version kept as an example).
