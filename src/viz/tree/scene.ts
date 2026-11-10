import { binaryLayout, btreeLayout } from '../../core/tree/layout';
import { N_CHANGED, N_CURRENT, N_FOUND, N_NEW, N_PATH } from '../../core/tree/types';
import type { CanvasTheme } from '../useCanvasTheme';

/** A drawable tree in canvas pixels. Node ids are pool slots, stable across frames, so positions can be tweened. */
export interface SceneNode { id: number; x: number; y: number; w: number; label: string[]; keyMarks: number[]; mark: number; badge: string | null; badgeAlert: boolean }
export interface Scene { kind: 'binary' | 'btree' | 'forest'; nodes: Map<number, SceneNode>; edges: { from: number; to: number; dx: number }[]; r: number; kw: number; kh: number; empty: boolean }

export const TREE_COLORS = { path: '#3b7dd8', current: '#d64545', new: '#3f9e6a', changed: '#8e44c9', found: '#3f9e6a', key: '#e3a21a' };

export function markColor(m: number): string | null {
  return m === N_CURRENT ? TREE_COLORS.current : m === N_NEW ? TREE_COLORS.new : m === N_CHANGED ? TREE_COLORS.changed
    : m === N_FOUND ? TREE_COLORS.found : m === N_PATH ? TREE_COLORS.path : null;
}

const pad = 24;

export function buildScene(kind: 'binary' | 'btree', st: readonly Float64Array[], w: number, h: number, showBalance: boolean): Scene {
  const nodes = new Map<number, SceneNode>();
  if (kind === 'binary') {
    const L = binaryLayout(st);
    const cols = Math.max(1, L.count), rows = Math.max(1, L.levels);
    // Small trees stay compact and centred: cap the gaps between neighbours and between levels.
    const colGap = cols === 1 ? 0 : Math.min(64, (w - 2 * pad) / (cols - 1));
    const rowGap = rows === 1 ? 0 : Math.min(90, (h - 2 * pad - 24) / (rows - 1));
    const r = Math.max(2.5, Math.min(18, (cols === 1 ? 64 : colGap) * 0.42, (rows === 1 ? 90 : rowGap) * 0.32));
    const x0 = (w - colGap * (cols - 1)) / 2;
    const X = (rank: number) => x0 + rank * colGap;
    const Y = (d: number) => pad + r + 6 + d * rowGap;
    for (const n of L.nodes) {
      nodes.set(n.id, {
        id: n.id, x: X(n.rank), y: Y(n.depth), w: 0, label: [String(n.key)], keyMarks: [], mark: n.mark,
        badge: showBalance && r >= 9 ? (n.balance > 0 ? `+${n.balance}` : String(n.balance)) : null, badgeAlert: Math.abs(n.balance) > 1,
      });
    }
    return { kind, nodes, edges: L.edges.map(([from, to]) => ({ from, to, dx: 0 })), r, kw: 0, kh: 0, empty: L.count === 0 };
  }
  const L = btreeLayout(st);
  const units = Math.max(1, L.units), rows = Math.max(1, L.levels);
  const kw = Math.max(3, Math.min(32, (w - 2 * pad) / units));
  const kh = Math.max(6, Math.min(26, ((h - 2 * pad) / rows) * 0.45));
  const x0 = (w - units * kw) / 2;
  const rowGap = rows === 1 ? 0 : Math.min(110, (h - 2 * pad - kh) / (rows - 1));
  const Y = (d: number) => pad + 8 + d * rowGap;
  for (const n of L.nodes) {
    nodes.set(n.id, {
      id: n.id, x: x0 + n.left * kw, y: Y(n.depth), w: n.width * kw, label: n.keys.map(String), keyMarks: n.keyMarks, mark: n.mark,
      badge: null, badgeAlert: false,
    });
  }
  return {
    kind, nodes, r: 0, kw, kh,
    edges: L.edges.map((e) => ({ from: e.from, to: e.to, dx: e.slot * kw })),
    empty: L.nodes.length === 0 || (L.nodes.length === 1 && L.nodes[0].keys.length === 0),
  };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** Draw `to`, with nodes moved part-way from where they were in `from` (t in 0..1). Nodes only in `from` fade out. */
export function drawScene(g: CanvasRenderingContext2D, w: number, h: number, from: Scene | null, to: Scene, t: number, theme: CanvasTheme) {
  g.clearRect(0, 0, w, h);
  const e = ease(Math.min(1, Math.max(0, t)));
  const pos = (id: number) => {
    const b = to.nodes.get(id), a = from?.nodes.get(id);
    if (!b) return a!;
    if (!a || e >= 1) return b;
    return { ...b, x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), w: lerp(a.w, b.w, e) };
  };

  if (to.empty) {
    g.fillStyle = theme.muted; g.font = '14px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Empty tree', w / 2, h / 2);
  }

  // fading nodes that no longer exist
  if (from && e < 1) {
    g.globalAlpha = 1 - e;
    for (const [id, n] of from.nodes) if (!to.nodes.has(id)) drawNode(g, from, n, theme);
    g.globalAlpha = 1;
  }

  // edges
  g.strokeStyle = theme.muted; g.lineWidth = 1.25;
  for (const ed of to.edges) {
    const a = pos(ed.from), b = pos(ed.to);
    if (!a || !b) continue;
    g.beginPath();
    if (to.kind === 'forest') {
      // child → parent pointer, arrowhead at the parent's edge
      const ang = Math.atan2(b.y - a.y, b.x - a.x), len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len > to.r * 2.2) {
        const ex = b.x - Math.cos(ang) * (to.r + 1), ey = b.y - Math.sin(ang) * (to.r + 1), size = Math.max(4, Math.min(8, to.r * 0.6));
        g.moveTo(a.x, a.y); g.lineTo(ex, ey); g.stroke();
        g.beginPath(); g.moveTo(ex, ey);
        g.lineTo(ex - size * Math.cos(ang - 0.45), ey - size * Math.sin(ang - 0.45));
        g.lineTo(ex - size * Math.cos(ang + 0.45), ey - size * Math.sin(ang + 0.45));
        g.closePath(); g.fillStyle = theme.muted; g.fill();
      }
      continue;
    }
    if (to.kind === 'binary') { g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); }
    else { const frac = a.w > 0 && to.nodes.get(ed.from) ? ed.dx / Math.max(1e-6, to.nodes.get(ed.from)!.w) : 0; g.moveTo(a.x + frac * a.w, a.y + to.kh); g.lineTo(b.x + b.w / 2, b.y); }
    g.stroke();
  }
  for (const id of to.nodes.keys()) drawNode(g, to, pos(id), theme);
}

function drawNode(g: CanvasRenderingContext2D, sc: Scene, n: SceneNode, theme: CanvasTheme) {
  const color = markColor(n.mark);
  if (sc.kind !== 'btree') {
    const r = sc.r;
    g.beginPath(); g.arc(n.x, n.y, r, 0, Math.PI * 2);
    g.fillStyle = theme.bg; g.fill();
    if (color) { g.globalAlpha *= 0.85; g.fillStyle = color; g.fill(); g.globalAlpha /= 0.85; }
    g.strokeStyle = color ?? theme.muted; g.lineWidth = n.mark ? 2 : 1.25; g.stroke();
    if (r >= 8) {
      g.fillStyle = color ? '#ffffff' : theme.text;
      g.font = `${Math.round(Math.min(13, r * 0.85))}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(n.label[0], n.x, n.y + 0.5);
    }
    if (n.badge) {
      g.font = '10px system-ui, sans-serif'; g.fillStyle = n.badgeAlert ? TREE_COLORS.current : theme.muted;
      g.textAlign = 'left'; g.fillText(n.badge, n.x + r + 2, n.y - r + 2);
    }
    return;
  }
  const { kw, kh } = sc, keys = n.label.length;
  g.fillStyle = theme.bg; g.fillRect(n.x, n.y, Math.max(n.w, kw), kh);
  if (color) { const a = g.globalAlpha; g.globalAlpha = a * 0.2; g.fillStyle = color; g.fillRect(n.x, n.y, Math.max(n.w, kw), kh); g.globalAlpha = a; }
  for (let i = 0; i < keys; i++) {
    if (n.keyMarks[i]) { const a = g.globalAlpha; g.globalAlpha = a * 0.55; g.fillStyle = TREE_COLORS.key; g.fillRect(n.x + i * kw, n.y, kw, kh); g.globalAlpha = a; }
  }
  g.strokeStyle = color ?? theme.muted; g.lineWidth = n.mark ? 2 : 1;
  g.strokeRect(n.x + 0.5, n.y + 0.5, Math.max(n.w, kw) - 1, kh - 1);
  if (kw >= 8) { g.strokeStyle = theme.line; g.lineWidth = 1; for (let i = 1; i < keys; i++) { g.beginPath(); g.moveTo(n.x + i * kw + 0.5, n.y + 2); g.lineTo(n.x + i * kw + 0.5, n.y + kh - 2); g.stroke(); } }
  if (kw >= 16 && kh >= 12) {
    g.fillStyle = theme.text; g.font = `${Math.round(Math.min(12, kw * 0.42, kh * 0.55))}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < keys; i++) g.fillText(n.label[i], n.x + i * kw + kw / 2, n.y + kh / 2 + 0.5);
  }
}
