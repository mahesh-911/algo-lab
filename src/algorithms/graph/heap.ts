/** Minimal binary min-heap of [key, node, edge] entries (internal to algorithms; not visualized). */
export class MinHeap {
  private keys: number[] = [];
  private nodes: number[] = [];
  private edges: number[] = [];

  get size() { return this.keys.length; }

  push(key: number, node: number, edge = -1): void {
    this.keys.push(key); this.nodes.push(node); this.edges.push(edge);
    let i = this.keys.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.less(i, p)) break;
      this.swap(i, p); i = p;
    }
  }

  pop(): [number, number, number] {
    const top: [number, number, number] = [this.keys[0], this.nodes[0], this.edges[0]];
    const last = this.keys.length - 1;
    this.swap(0, last);
    this.keys.pop(); this.nodes.pop(); this.edges.pop();
    let i = 0;
    for (;;) {
      const l = 2 * i + 1, r = l + 1;
      let m = i;
      if (l < this.keys.length && this.less(l, m)) m = l;
      if (r < this.keys.length && this.less(r, m)) m = r;
      if (m === i) break;
      this.swap(i, m); i = m;
    }
    return top;
  }

  // Ties broken by node id so runs are deterministic.
  private less(i: number, j: number) { return this.keys[i] < this.keys[j] || (this.keys[i] === this.keys[j] && this.nodes[i] < this.nodes[j]); }
  private swap(i: number, j: number) {
    [this.keys[i], this.keys[j]] = [this.keys[j], this.keys[i]];
    [this.nodes[i], this.nodes[j]] = [this.nodes[j], this.nodes[i]];
    [this.edges[i], this.edges[j]] = [this.edges[j], this.edges[i]];
  }
}
