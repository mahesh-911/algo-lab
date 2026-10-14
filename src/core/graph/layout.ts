import { mulberry32 } from '../generators';
import type { LayoutKind } from './generators';
import type { Graph } from './types';

type Pt = { x: number; y: number };

function normalize(pts: Pt[]): Pt[] {
  if (pts.length === 0) return pts;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
  const sx = maxX - minX || 1, sy = maxY - minY || 1;
  return pts.map((p) => ({ x: maxX === minX ? 0.5 : (p.x - minX) / sx, y: maxY === minY ? 0.5 : (p.y - minY) / sy }));
}

export function circleLayout(n: number): Pt[] {
  return Array.from({ length: n }, (_, i) => ({ x: 0.5 + 0.5 * Math.cos((2 * Math.PI * i) / n - Math.PI / 2), y: 0.5 + 0.5 * Math.sin((2 * Math.PI * i) / n - Math.PI / 2) }));
}

/** Fruchterman–Reingold, deterministic (seeded jitter). O(V²) per iteration, so capped. */
export function forceLayout(g: Graph): Pt[] {
  const n = g.labels.length;
  if (n <= 2 || n > 600) return circleLayout(n);
  const rng = mulberry32(n * 7919 + g.edges.length);
  const pos = circleLayout(n).map((p) => ({ x: p.x + (rng() - 0.5) * 0.05, y: p.y + (rng() - 0.5) * 0.05 }));
  const k = Math.sqrt(1 / n);
  const iterations = n <= 100 ? 300 : n <= 300 ? 150 : 60;
  const dx = new Float64Array(n), dy = new Float64Array(n);
  let temp = 0.1;
  for (let it = 0; it < iterations; it++) {
    dx.fill(0); dy.fill(0);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const ddx = pos[i].x - pos[j].x, ddy = pos[i].y - pos[j].y;
      const d2 = Math.max(1e-6, ddx * ddx + ddy * ddy);
      const f = (k * k) / d2; // repulsion k²/d, applied along (ddx, ddy)/d
      dx[i] += ddx * f; dy[i] += ddy * f; dx[j] -= ddx * f; dy[j] -= ddy * f;
    }
    for (const { u, v } of g.edges) {
      if (u === v) continue;
      const ddx = pos[u].x - pos[v].x, ddy = pos[u].y - pos[v].y;
      const d = Math.max(1e-3, Math.hypot(ddx, ddy));
      const f = d / k; // attraction d²/k, applied along (ddx, ddy)/d
      dx[u] -= ddx * f; dy[u] -= ddy * f; dx[v] += ddx * f; dy[v] += ddy * f;
    }
    for (let i = 0; i < n; i++) {
      const len = Math.hypot(dx[i], dy[i]) || 1;
      const step = Math.min(len, temp);
      pos[i].x += (dx[i] / len) * step; pos[i].y += (dy[i] / len) * step;
      // gentle pull to the centre keeps disconnected parts on screen
      pos[i].x += (0.5 - pos[i].x) * 0.01; pos[i].y += (0.5 - pos[i].y) * 0.01;
    }
    temp *= 0.98;
  }
  return normalize(pos);
}

/** Layers by longest path from sources (DAG-like) or BFS depth; nodes ordered within a layer by parent average. */
export function layeredLayout(g: Graph): Pt[] {
  const n = g.labels.length;
  const out: number[][] = g.labels.map(() => []), inn: number[][] = g.labels.map(() => []);
  for (const { u, v } of g.edges) { if (u === v) continue; out[u].push(v); inn[v].push(u); if (!g.directed) { out[v].push(u); inn[u].push(v); } }
  const layer = new Int32Array(n).fill(-1);
  if (g.directed) {
    // Kahn order gives longest-path layers; nodes on cycles get placed after their placed parents.
    const indeg = Int32Array.from(inn, (l) => l.length);
    const q: number[] = [];
    for (let u = 0; u < n; u++) if (indeg[u] === 0) { q.push(u); layer[u] = 0; }
    for (let h = 0; h < q.length; h++) for (const v of out[q[h]]) {
      layer[v] = Math.max(layer[v], layer[q[h]] + 1);
      if (--indeg[v] === 0) q.push(v);
    }
    for (let u = 0; u < n; u++) if (layer[u] < 0) layer[u] = Math.max(0, ...inn[u].map((p) => layer[p] + 1));
  } else {
    for (let s = 0; s < n; s++) {
      if (layer[s] >= 0) continue;
      layer[s] = 0;
      const q = [s];
      for (let h = 0; h < q.length; h++) for (const v of out[q[h]]) if (layer[v] < 0) { layer[v] = layer[q[h]] + 1; q.push(v); }
    }
  }
  const layers: number[][] = [];
  for (let u = 0; u < n; u++) (layers[layer[u]] ??= []).push(u);
  const x = new Float64Array(n);
  layers.forEach((nodes, li) => {
    if (li > 0) {
      const bary = (u: number) => { const ps = inn[u].filter((p) => layer[p] < li); return ps.length ? ps.reduce((s, p) => s + x[p], 0) / ps.length : 0.5; };
      nodes.sort((a, b) => bary(a) - bary(b) || a - b);
    }
    nodes.forEach((u, i) => { x[u] = (i + 0.5) / nodes.length; });
  });
  const L = Math.max(1, layers.length - 1);
  return Array.from({ length: n }, (_, u) => ({ x: x[u], y: layers.length === 1 ? 0.5 : layer[u] / L }));
}

export function layoutGraph(g: Graph, kind: LayoutKind): Pt[] {
  switch (kind) {
    case 'circle': return circleLayout(g.labels.length);
    case 'layered': return layeredLayout(g);
    case 'grid': return g.positions ?? forceLayout(g);
    default: return forceLayout(g);
  }
}
