import { N_CURRENT, N_FOUND, N_PATH } from '../../core/tree/types';
import type { Trie } from '../../searchEngine/trie';
import type { Scene, SceneNode } from '../../viz/tree/scene';

export const TRIE_VIEW_LIMIT = 120;

/** Which trie nodes to draw: the path typed so far, then the subtree below it (breadth-first, capped). */
export function visibleTrie(trie: Trie, prefix: string) {
  const { path, node } = trie.walk(prefix);
  const visible = new Set(path);
  let hidden = 0;
  if (node >= 0) {
    const queue = [node];
    for (let q = 0; q < queue.length; q++) {
      for (const c of [...trie.nodes[queue[q]].children.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, id]) => id)) {
        if (visible.size < TRIE_VIEW_LIMIT) { visible.add(c); queue.push(c); } else hidden++;
      }
    }
  }
  return { path, node, visible, hidden };
}

const pad = 22;

/** Tidy layout of the visible part: leaves left to right, parents centred over their children. */
export function buildTrieScene(trie: Trie, prefix: string, results: readonly { node: number; count: number }[], w: number, h: number): Scene {
  const { path, node, visible } = visibleTrie(trie, prefix);
  const kids = (id: number) => [...trie.nodes[id].children.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, c]) => c).filter((c) => visible.has(c));
  const slot = new Map<number, number>();
  let cursor = 0, levels = 1;
  const stack: [number, number][] = [[0, 0]];
  while (stack.length) {
    const top = stack[stack.length - 1], [id, i] = top, ch = kids(id);
    levels = Math.max(levels, trie.nodes[id].depth + 1);
    if (i < ch.length) { top[1]++; stack.push([ch[i], 0]); continue; }
    stack.pop();
    slot.set(id, ch.length ? (slot.get(ch[0])! + slot.get(ch[ch.length - 1])!) / 2 : cursor++);
  }
  const units = Math.max(1, cursor);
  const colGap = units <= 1 ? 0 : Math.min(44, (w - 2 * pad) / (units - 1));
  const rowGap = levels <= 1 ? 0 : Math.min(58, (h - 2 * pad - 20) / (levels - 1));
  const r = Math.max(3, Math.min(14, (units <= 1 ? 44 : colGap) * 0.42, (levels <= 1 ? 58 : rowGap) * 0.36));
  const x0 = (w - colGap * (units - 1)) / 2;
  const onPath = new Set(path), found = new Map(results.map((x) => [x.node, x.count]));
  const nodes = new Map<number, SceneNode>(), edges: Scene['edges'] = [];
  for (const id of visible) {
    const t = trie.nodes[id];
    const mark = id === node && id !== 0 ? N_CURRENT : found.has(id) ? N_FOUND : onPath.has(id) && id !== 0 ? N_PATH : 0;
    nodes.set(id, {
      id, x: x0 + slot.get(id)! * colGap, y: pad + r + t.depth * rowGap, w: 0,
      label: [id === 0 ? '\u2022' : t.char], keyMarks: [], mark,
      badge: found.has(id) ? `${t.prefix} \u00d7${found.get(id)}` : null, badgeAlert: false,
    });
    if (t.parent >= 0 && visible.has(t.parent)) edges.push({ from: t.parent, to: id, dx: 0 });
  }
  return { kind: 'forest', nodes, edges, r, kw: 0, kh: 0, empty: false };
}
