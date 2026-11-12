/** A trie over words with counts. Node 0 is the root; ids are stable, so drawings can animate between prefixes. */
export interface TrieNode { id: number; char: string; parent: number; depth: number; children: Map<string, number>; count: number; prefix: string }

export class Trie {
  nodes: TrieNode[] = [{ id: 0, char: '', parent: -1, depth: 0, children: new Map(), count: 0, prefix: '' }];

  constructor(words?: Iterable<[string, number]>) { if (words) for (const [w, c] of words) this.insert(w, c); }

  insert(word: string, count = 1) {
    let node = this.nodes[0];
    for (const ch of word) {
      let next = node.children.get(ch);
      if (next === undefined) {
        next = this.nodes.length;
        this.nodes.push({ id: next, char: ch, parent: node.id, depth: node.depth + 1, children: new Map(), count: 0, prefix: node.prefix + ch });
        node.children.set(ch, next);
      }
      node = this.nodes[next];
    }
    node.count += count;
  }

  /** The nodes visited while typing `prefix`, and the node it ends at (−1 if no word starts that way). */
  walk(prefix: string): { path: number[]; node: number } {
    const path = [0];
    let node = 0;
    for (const ch of prefix) {
      const next = this.nodes[node].children.get(ch);
      if (next === undefined) return { path, node: -1 };
      node = next;
      path.push(node);
    }
    return { path, node };
  }

  /** The k most frequent words starting with `prefix` (ties alphabetical), and how many nodes were searched. */
  complete(prefix: string, k: number): { path: number[]; node: number; results: { word: string; count: number; node: number }[]; visited: number } {
    const { path, node } = this.walk(prefix);
    if (node < 0) return { path, node, results: [], visited: 0 };
    const found: { word: string; count: number; node: number }[] = [];
    const stack = [node];
    let visited = 0;
    while (stack.length) {
      const x = this.nodes[stack.pop()!];
      visited++;
      if (x.count > 0) found.push({ word: x.prefix, count: x.count, node: x.id });
      for (const c of x.children.values()) stack.push(c);
    }
    found.sort((a, b) => b.count - a.count || (a.word < b.word ? -1 : 1));
    return { path, node, results: found.slice(0, k), visited };
  }

  get size() { return this.nodes.length; }
}
