import { DMARK, PARENT, RANK } from '../../core/dsu/types';
import type { Scene, SceneNode } from '../tree/scene';

const pad = 24;

/**
 * Lays out union-find trees side by side: children under their parent (by element number),
 * parents centred over their children, roots on the top row. Edges run child → parent.
 */
export function buildForestScene(st: readonly Float64Array[], w: number, h: number, showRank: boolean): Scene {
  const n = st[PARENT].length;
  const children: number[][] = Array.from({ length: n }, () => []);
  const roots: number[] = [];
  for (let x = 0; x < n; x++) { const p = st[PARENT][x]; if (p >= 0) children[p].push(x); else roots.push(x); }

  const slot = new Float64Array(n), depth = new Int32Array(n);
  let cursor = 0, levels = 1;
  // iterative post-order so a 2,000-long chain can't overflow the stack
  for (const r of roots) {
    const stack: [number, number, number][] = [[r, 0, 0]]; // node, depth, next child index
    while (stack.length) {
      const top = stack[stack.length - 1];
      const [x, d, i] = top;
      depth[x] = d; levels = Math.max(levels, d + 1);
      if (i < children[x].length) { top[2]++; stack.push([children[x][i], d + 1, 0]); continue; }
      stack.pop();
      const ch = children[x];
      slot[x] = ch.length ? (slot[ch[0]] + slot[ch[ch.length - 1]]) / 2 : cursor++;
    }
    cursor += 0.5; // a little air between sets
  }
  const units = Math.max(1, cursor - 0.5);
  const colGap = units <= 1 ? 0 : Math.min(56, (w - 2 * pad) / (units - 1));
  const rowGap = levels <= 1 ? 0 : Math.min(80, (h - 2 * pad - 24) / (levels - 1));
  const r = Math.max(2, Math.min(17, (units <= 1 ? 56 : colGap) * 0.42, (levels <= 1 ? 80 : rowGap) * 0.32));
  const x0 = (w - colGap * (units - 1)) / 2;

  const nodes = new Map<number, SceneNode>();
  const edges: Scene['edges'] = [];
  for (let x = 0; x < n; x++) {
    nodes.set(x, {
      id: x, x: x0 + slot[x] * colGap, y: pad + r + 6 + depth[x] * rowGap, w: 0, label: [String(x)], keyMarks: [],
      mark: st[DMARK][x], badge: showRank && r >= 9 && st[PARENT][x] < 0 ? `r${st[RANK][x]}` : null, badgeAlert: false,
    });
    if (st[PARENT][x] >= 0) edges.push({ from: x, to: st[PARENT][x], dx: 0 });
  }
  return { kind: 'forest', nodes, edges, r, kw: 0, kh: 0, empty: n === 0 };
}
