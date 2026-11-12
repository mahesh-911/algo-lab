/**
 * The document collection. Pages are written in a small text format so they can be edited in one box:
 *
 *   ## Title
 *   links: Other title, Another title
 *   Body text…
 */
export interface Doc { id: number; title: string; body: string; links: number[] }
export interface Corpus { docs: Doc[]; warnings: string[] }

export const MAX_DOCS = 60;
export const MAX_CORPUS_CHARS = 60_000;

export type CorpusParse = { ok: true; corpus: Corpus } | { ok: false; error: string };

export function parseCorpus(source: string): CorpusParse {
  if (source.length > MAX_CORPUS_CHARS) return { ok: false, error: `That is ${source.length.toLocaleString()} characters; the limit is ${MAX_CORPUS_CHARS.toLocaleString()}.` };
  const pages: { title: string; linkNames: string[]; body: string[]; line: number }[] = [];
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  lines.forEach((raw, i) => {
    const line = raw.trimEnd();
    const head = /^##\s+(.+)$/.exec(line);
    if (head) { pages.push({ title: head[1].trim(), linkNames: [], body: [], line: i + 1 }); return; }
    const page = pages[pages.length - 1];
    if (!page) { if (line.trim()) pages.push({ title: '', linkNames: [], body: [line], line: i + 1 }); return; }
    const links = /^links?:\s*(.*)$/i.exec(line);
    if (links && page.body.length === 0) { page.linkNames.push(...links[1].split(',').map((s) => s.trim()).filter(Boolean)); return; }
    page.body.push(line);
  });
  if (pages.length && pages[0].title === '') return { ok: false, error: 'Start each page with a title line like “## Binary search”.' };
  if (!pages.length) return { ok: false, error: 'There are no pages. Start each page with a title line like “## Binary search”.' };
  if (pages.length > MAX_DOCS) return { ok: false, error: `That is ${pages.length} pages; the limit is ${MAX_DOCS}.` };
  const byTitle = new Map<string, number>();
  for (const [i, p] of pages.entries()) {
    const key = p.title.toLowerCase();
    if (byTitle.has(key)) return { ok: false, error: `Two pages are called “${p.title}” (line ${p.line}). Titles must be unique, because links use them.` };
    byTitle.set(key, i);
  }
  const warnings: string[] = [];
  const docs = pages.map((p, id) => {
    const links: number[] = [];
    for (const name of p.linkNames) {
      const to = byTitle.get(name.toLowerCase());
      if (to === undefined) warnings.push(`“${p.title}” links to “${name}”, which isn’t a page.`);
      else if (to === id) warnings.push(`“${p.title}” links to itself; ignored.`);
      else if (!links.includes(to)) links.push(to);
    }
    const body = p.body.join('\n').trim();
    if (!body) warnings.push(`“${p.title}” has no text.`);
    return { id, title: p.title, body, links };
  });
  return { ok: true, corpus: { docs, warnings } };
}

export function serializeCorpus(docs: readonly Doc[]): string {
  return docs.map((d) => [`## ${d.title}`, ...(d.links.length ? [`links: ${d.links.map((l) => docs[l].title).join(', ')}`] : []), d.body].join('\n')).join('\n\n');
}

/** A small web of pages about this lab's own topics. */
export const DEFAULT_CORPUS_SOURCE = `## Sorting
links: Merge sort, Quick sort, Binary search
Sorting puts items in order. Comparison sorts such as merge sort and quick sort need about n log n comparisons, and no comparison sort can do better. Sorted data makes binary search possible and makes duplicates sit next to each other.

## Merge sort
links: Sorting, Divide and conquer
Merge sort splits the array in half, sorts each half recursively, and merges the two sorted halves. It always takes n log n time, it is stable, and it needs extra memory for merging. It is the classic divide and conquer algorithm.

## Quick sort
links: Sorting, Divide and conquer
Quick sort picks a pivot, partitions the array into smaller and larger items, and sorts each part recursively. It is usually the fastest sort in practice, but a bad pivot on sorted input makes it quadratic. A random pivot avoids that.

## Divide and conquer
links: Merge sort, Quick sort, Binary search
Divide and conquer splits a problem into smaller copies of itself, solves them recursively, and combines the answers. Merge sort, quick sort and binary search all follow this pattern, and the master theorem gives their running times.

## Binary search
links: Sorting, Divide and conquer
Binary search finds an item in a sorted array by comparing with the middle element and discarding half of the range each time. It needs only log n comparisons. Lower bound and upper bound variants find where an item would be inserted.

## Hash table
links: Inverted index
A hash table maps keys to values using a hash function to pick a bucket. Lookups take constant time on average, but many collisions in one bucket make them slow. Search engines use hash tables to find the posting list of a word.

## Graph
links: Breadth-first search, Dijkstra's algorithm, PageRank
A graph is a set of nodes joined by edges. The web is a graph: pages are nodes and links are directed edges. Graphs are stored as adjacency lists when they are sparse.

## Breadth-first search
links: Graph, Dijkstra's algorithm
Breadth-first search explores a graph level by level using a queue. It finds shortest paths when every edge has the same weight, and web crawlers use it to discover pages a few links away from a starting page.

## Dijkstra's algorithm
links: Graph, Breadth-first search
Dijkstra's algorithm finds shortest paths from one node when edge weights are not negative. It repeatedly takes the closest unfinished node from a priority queue, such as a binary heap, and relaxes its edges.

## PageRank
links: Graph, Search engine
PageRank scores a page by the links pointing to it. A random surfer follows links and sometimes jumps to a random page; the share of time spent on each page is its rank. Links from important pages count for more. Search engines combine PageRank with text relevance.

## Inverted index
links: Search engine, Hash table, Trie
An inverted index maps every word to the list of documents that contain it, called a posting list. To answer a query with several words, the engine intersects their posting lists, starting with the shortest one.

## BM25
links: Search engine, Inverted index
BM25 ranks documents for a query. A word counts more when it appears often in a document, but with diminishing returns, and rare words count more than common ones. Long documents are penalised so they don't win just by being long.

## Trie
links: Inverted index, Search engine
A trie is a tree of characters where each path from the root spells a word prefix. Typing a prefix walks down the trie, and every word below that node is a possible completion. Search boxes use tries for autocomplete.

## Edit distance
links: Search engine, Dynamic programming
Edit distance counts the insertions, deletions and substitutions needed to turn one word into another. Spelling correction suggests the indexed word with the smallest edit distance to a misspelled query word.

## Dynamic programming
links: Edit distance, Divide and conquer
Dynamic programming solves a problem by combining answers to overlapping subproblems and storing each answer in a table. Edit distance, longest common subsequence and the knapsack problem are classic examples.

## Search engine
links: Inverted index, BM25, PageRank, Trie, Edit distance
A search engine crawls pages, builds an inverted index, and answers queries in milliseconds. It corrects typos with edit distance, suggests completions with a trie, finds matching pages through posting lists, and orders them by text relevance such as BM25 together with link authority such as PageRank.`;
