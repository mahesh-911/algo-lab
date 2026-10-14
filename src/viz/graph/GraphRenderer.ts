import type { EventView } from '../../core/engine/EventTape';
import {
  CURRENT, DIST, DONE, E_REJECTED, E_SEEN, E_TREE, EDGE_STATE, EV, FRONTIER, NODE_STATE, type Graph,
} from '../../core/graph/types';
import { fmtNum } from '../../algorithms/graph/summaries';
import type { Renderer } from '../Renderer';

export interface GraphTheme { bg: string; text: string; line: string; muted: string }

export interface GraphFrame {
  graph: Graph | null;
  state: readonly Float64Array[] | null; // null => draw the bare graph
  event: EventView | undefined;
  start: number;                          // -1 when the algorithm has no start node
  theme: GraphTheme;
}

export const GRAPH_COLORS = {
  frontier: '#e3a21a', current: '#d64545', done: '#3b7dd8', tree: '#3f9e6a', examine: '#e3a21a', relax: '#8e44c9', reject: '#d64545',
};

function arrow(g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, r: number, size: number) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const tx = x2 - Math.cos(a) * r, ty = y2 - Math.sin(a) * r;
  g.beginPath();
  g.moveTo(tx, ty);
  g.lineTo(tx - size * Math.cos(a - 0.4), ty - size * Math.sin(a - 0.4));
  g.lineTo(tx - size * Math.cos(a + 0.4), ty - size * Math.sin(a + 0.4));
  g.closePath();
  g.fill();
}

/** Which edge (if any) the current event is about, and how to emphasise it. */
function eventEdge(ev: EventView | undefined): { e: number; color: string } | null {
  if (!ev) return null;
  if (ev.kind === EV.examine) return { e: ev.a, color: GRAPH_COLORS.examine };
  if (ev.kind === EV.relax) return { e: ev.a, color: GRAPH_COLORS.relax };
  if (ev.kind === EV.tree) return { e: ev.a, color: GRAPH_COLORS.tree };
  if (ev.kind === EV.reject) return { e: ev.a, color: GRAPH_COLORS.reject };
  if (ev.kind === EV.discover && ev.c >= 0) return { e: ev.c, color: GRAPH_COLORS.frontier };
  return null;
}

export const graphRenderer: Renderer<GraphFrame> = {
  draw(g, w, h, f) {
    g.clearRect(0, 0, w, h);
    const graph = f.graph;
    if (!graph || !graph.positions || w === 0) return;
    const n = graph.labels.length;
    const r = Math.max(2.5, Math.min(16, Math.min(w, h) / (Math.sqrt(n) * 3.4)));
    const big = r >= 9 && n <= 80;
    const pad = r + (big ? 18 : 6);
    const X = (u: number) => pad + graph.positions![u].x * (w - 2 * pad);
    const Y = (u: number) => pad + graph.positions![u].y * (h - 2 * pad);
    const ns = f.state?.[NODE_STATE], es = f.state?.[EDGE_STATE], dist = f.state?.[DIST];
    const hl = eventEdge(f.event);
    const showWeights = graph.weighted && big && graph.edges.length <= 150;

    // edges
    g.lineCap = 'round';
    graph.edges.forEach(({ u, v }, e) => {
      if (u === v) return;
      const s = es ? es[e] : 0;
      g.setLineDash(s === E_REJECTED ? [4, 4] : []);
      g.strokeStyle = s === E_TREE ? GRAPH_COLORS.tree : s === E_REJECTED ? f.theme.muted : s === E_SEEN ? f.theme.muted : f.theme.line;
      g.lineWidth = s === E_TREE ? Math.max(2, r / 3) : 1;
      g.beginPath(); g.moveTo(X(u), Y(u)); g.lineTo(X(v), Y(v)); g.stroke();
      if (graph.directed) { g.fillStyle = g.strokeStyle; arrow(g, X(u), Y(u), X(v), Y(v), r + 1, Math.max(5, r * 0.7)); }
    });
    g.setLineDash([]);
    if (hl) {
      const { u, v } = graph.edges[hl.e];
      g.strokeStyle = hl.color; g.fillStyle = hl.color;
      g.lineWidth = Math.max(3, r / 2.2);
      g.beginPath(); g.moveTo(X(u), Y(u)); g.lineTo(X(v), Y(v)); g.stroke();
      if (graph.directed) arrow(g, X(u), Y(u), X(v), Y(v), r + 1, Math.max(6, r * 0.8));
    }

    // weights
    if (showWeights) {
      g.font = '11px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      graph.edges.forEach(({ u, v, w: wt }) => {
        if (u === v) return;
        const mx = (X(u) + X(v)) / 2, my = (Y(u) + Y(v)) / 2, t = fmtNum(wt);
        const tw = g.measureText(t).width + 6;
        g.fillStyle = f.theme.bg; g.fillRect(mx - tw / 2, my - 7, tw, 14);
        g.fillStyle = f.theme.text; g.fillText(t, mx, my);
      });
    }

    // nodes
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${Math.round(Math.min(13, r * 0.95))}px system-ui, sans-serif`;
    for (let u = 0; u < n; u++) {
      const s = ns ? ns[u] : 0;
      const fill = s === FRONTIER ? GRAPH_COLORS.frontier : s === CURRENT ? GRAPH_COLORS.current : s === DONE ? GRAPH_COLORS.done : f.theme.bg;
      g.beginPath(); g.arc(X(u), Y(u), r, 0, Math.PI * 2);
      g.fillStyle = fill; g.fill();
      g.lineWidth = u === f.start ? 3 : 1.25;
      g.strokeStyle = u === f.start ? f.theme.text : s === 0 ? f.theme.muted : fill;
      g.stroke();
      if (big) {
        g.fillStyle = s === 0 ? f.theme.text : '#ffffff';
        g.fillText(graph.labels[u].slice(0, 4), X(u), Y(u) + 0.5);
        const d = dist?.[u];
        if (d !== undefined && Number.isFinite(d)) {
          g.fillStyle = f.theme.text;
          g.font = '11px system-ui, sans-serif';
          g.fillText(fmtNum(d), X(u), Y(u) - r - 8);
          g.font = `${Math.round(Math.min(13, r * 0.95))}px system-ui, sans-serif`;
        }
      }
    }
  },
};
