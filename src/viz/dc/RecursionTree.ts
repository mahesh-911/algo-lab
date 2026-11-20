import type { Renderer } from '../Renderer';
import type { CanvasTheme } from '../useCanvasTheme';

/** A recursion tree with a fixed layout: every call is placed up front, and the frame says which have started or returned. */
export interface RNode { parent: number; label: string; result?: string }
export const R_UNSEEN = 0, R_ACTIVE = 1, R_DONE = 2;

export interface TreeLayout { x: Float64Array; y: Float64Array; depth: Int32Array; levels: number; slots: number }

/** Leaves get evenly spaced slots in order; each parent sits over the middle of its children. Coordinates are 0..1. */
export function layoutTree(nodes: readonly RNode[]): TreeLayout {
  const n = nodes.length, kids: number[][] = nodes.map(() => []), roots: number[] = [];
  nodes.forEach((v, i) => (v.parent >= 0 ? kids[v.parent].push(i) : roots.push(i)));
  const slot = new Float64Array(n), depth = new Int32Array(n);
  let next = 0, levels = 1;
  const stack: [number, number][] = roots.slice().reverse().map((r) => [r, 0]);
  while (stack.length) {
    const top = stack[stack.length - 1], [v, i] = top;
    if (i === 0 && nodes[v].parent >= 0) depth[v] = depth[nodes[v].parent] + 1;
    levels = Math.max(levels, depth[v] + 1);
    if (i < kids[v].length) { top[1]++; stack.push([kids[v][i], 0]); continue; }
    stack.pop();
    slot[v] = kids[v].length ? (slot[kids[v][0]] + slot[kids[v][kids[v].length - 1]]) / 2 : next++;
  }
  const slots = Math.max(1, next);
  const x = slot.map((s) => (slots === 1 ? 0.5 : s / (slots - 1)));
  const y = Float64Array.from(depth, (d) => (levels === 1 ? 0 : d / (levels - 1)));
  return { x, y, depth, levels, slots };
}

export interface RecursionFrame {
  nodes: readonly RNode[];
  layout: TreeLayout;
  status: (i: number) => number;
  current: number;
  theme: CanvasTheme;
  accent?: string;
}

const COL = { current: '#d64545', active: '#3b7dd8', done: '#3f9e6a' };

export const recursionRenderer: Renderer<RecursionFrame> = {
  draw(g, w, h, f) {
    const { nodes, layout: L, theme: th } = f;
    g.fillStyle = th.bg; g.fillRect(0, 0, w, h);
    if (!nodes.length) return;
    const pad = 16, top = 20, bottom = 16;
    const colW = L.slots === 1 ? w - 2 * pad : (w - 2 * pad) / (L.slots - 1);
    const rowH = L.levels === 1 ? 0 : (h - top - bottom - 28) / (L.levels - 1);
    // box size: as wide as the leaf spacing allows; below ~38px, calls become dots
    const boxW = Math.min(150, Math.max(6, colW * 0.92)), boxH = Math.min(30, Math.max(6, rowH * 0.6));
    const boxes = boxW >= 38 && boxH >= 18;
    const X = (i: number) => pad + (L.slots === 1 ? (w - 2 * pad) / 2 : L.x[i] * (w - 2 * pad));
    const Y = (i: number) => top + (L.levels === 1 ? 0 : L.y[i] * (L.levels - 1) * rowH) + boxH / 2;
    const r = Math.max(2, Math.min(7, colW * 0.4, rowH * 0.25));

    // edges
    g.lineWidth = 1;
    for (let i = 0; i < nodes.length; i++) {
      const p = nodes[i].parent;
      if (p < 0) continue;
      const seen = f.status(i) !== 0;
      g.strokeStyle = seen ? th.muted : th.line;
      g.globalAlpha = seen ? 0.8 : 0.35;
      g.beginPath(); g.moveTo(X(p), Y(p) + (boxes ? boxH / 2 : r)); g.lineTo(X(i), Y(i) - (boxes ? boxH / 2 : r)); g.stroke();
    }
    g.globalAlpha = 1;

    // nodes
    const fontPx = Math.max(9, Math.min(12, boxH * 0.42));
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < nodes.length; i++) {
      const s = f.status(i), cur = i === f.current;
      const stroke = cur ? COL.current : s === 1 ? COL.active : s === 2 ? COL.done : th.line;
      g.globalAlpha = s === 0 ? 0.35 : 1;
      if (boxes) {
        const x = X(i) - boxW / 2, y = Y(i) - boxH / 2;
        g.fillStyle = cur ? 'rgba(214,69,69,.12)' : s === 2 ? 'rgba(63,158,106,.12)' : th.panel;
        g.beginPath(); g.roundRect(x, y, boxW, boxH, 4); g.fill();
        g.strokeStyle = stroke; g.lineWidth = cur ? 2 : 1; g.stroke();
        g.fillStyle = th.text; g.font = `${fontPx}px ui-monospace, Consolas, monospace`;
        const text = s === 2 && nodes[i].result ? `= ${nodes[i].result}` : nodes[i].label;
        g.fillText(fit(g, text, boxW - 6), X(i), Y(i) + 0.5);
      } else {
        g.fillStyle = s === 0 ? th.bg : cur ? COL.current : s === 1 ? COL.active : COL.done;
        g.beginPath(); g.arc(X(i), Y(i), cur ? r + 2 : r, 0, Math.PI * 2); g.fill();
        g.strokeStyle = stroke; g.lineWidth = 1; g.stroke();
      }
    }
    g.globalAlpha = 1;
    // the current call's label, always readable even when nodes are dots
    if (!boxes && f.current >= 0) {
      const c = f.current, text = f.status(c) === 2 && nodes[c].result ? `${nodes[c].label} = ${nodes[c].result}` : nodes[c].label;
      g.font = '12px ui-monospace, Consolas, monospace'; g.fillStyle = th.text;
      const tw = g.measureText(text).width + 12, x = Math.max(pad, Math.min(w - pad - tw, X(c) - tw / 2)), y = Math.min(h - 22, Y(c) + r + 6);
      g.fillStyle = th.panel; g.fillRect(x, y, tw, 18); g.strokeStyle = COL.current; g.strokeRect(x + 0.5, y + 0.5, tw - 1, 17);
      g.fillStyle = th.text; g.textAlign = 'left'; g.fillText(text, x + 6, y + 9.5);
    }
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = '11px system-ui, sans-serif'; g.fillStyle = th.muted;
    g.fillText(`${nodes.length.toLocaleString()} calls, ${L.levels} level${L.levels === 1 ? '' : 's'}`, pad, h - 4);
  },
};

function fit(g: CanvasRenderingContext2D, s: string, w: number) {
  if (g.measureText(s).width <= w) return s;
  let t = s;
  while (t.length > 2 && g.measureText(`${t}…`).width > w) t = t.slice(0, -1);
  return `${t}…`;
}
