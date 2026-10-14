import { fmtVal } from '../../algorithms/dp/util';
import type { EventView } from '../../core/engine/EventTape';
import { FILLED, M_CURRENT, M_DEP, MARK, ON_PATH, STATUS, VALUE, VISITS, type TableShape } from '../../core/dp/types';
import type { Renderer } from '../Renderer';
import type { CanvasTheme } from '../useCanvasTheme';

export interface DPFrame {
  shape: TableShape | null;
  state: readonly Float64Array[] | null;
  event: EventView | undefined;
  showVisits: boolean;
  theme: CanvasTheme;
}

export const DP_COLORS = { filled: '#3b7dd8', current: '#d64545', dep: '#e3a21a', path: '#3f9e6a' };

export interface TableLayout {
  cell: number;               // cell side in px
  x0: number; y0: number;     // top-left of cell (0, 0)
  perRow: number;             // cells per drawn row (wrapped 1-row tables), else cols
  wrapped: boolean;
  headerW: number; headerH: number;
  pos(r: number, c: number): { x: number; y: number };
}

/** Square cells, as large as fit (max 56px). One-row tables wrap into a block. */
export function layoutTable(t: TableShape, w: number, h: number, g?: CanvasRenderingContext2D): TableLayout {
  const pad = 8;
  const W = Math.max(1, w - 2 * pad), H = Math.max(1, h - 2 * pad);
  if (t.rows === 1) {
    let cell = Math.min(56, Math.sqrt((W * H) / Math.max(1, t.cols)));
    while (cell > 1 && Math.floor(W / cell) * Math.floor(H / cell) < t.cols) cell -= 0.5;
    cell = Math.max(1, cell);
    const perRow = Math.max(1, Math.min(t.cols, Math.floor(W / cell)));
    const drawnRows = Math.ceil(t.cols / perRow);
    const x0 = pad + (W - perRow * cell) / 2, y0 = pad + (H - drawnRows * cell) / 2;
    return { cell, x0, y0, perRow, wrapped: true, headerW: 0, headerH: 0, pos: (_r, c) => ({ x: x0 + (c % perRow) * cell, y: y0 + Math.floor(c / perRow) * cell }) };
  }
  const fit = (hw: number, hh: number) => Math.min(56, (W - hw) / t.cols, (H - hh) / t.rows);
  let headerW = 0, headerH = 0;
  if (t.rowLabels || t.colLabels) {
    headerH = t.rowTitle || t.colTitle ? 34 : 18;
    let longest = 24;
    if (g && t.rowLabels) { g.font = '11px system-ui, sans-serif'; for (const l of t.rowLabels) longest = Math.max(longest, g.measureText(l).width + 12); }
    headerW = Math.min(120, longest);
    if (fit(headerW, headerH) < 12) { headerW = 0; headerH = 0; }
  }
  const cell = Math.max(0.5, fit(headerW, headerH));
  const x0 = pad + headerW + (W - headerW - t.cols * cell) / 2;
  const y0 = pad + headerH + (H - headerH - t.rows * cell) / 2;
  return { cell, x0, y0, perRow: t.cols, wrapped: false, headerW, headerH, pos: (r, c) => ({ x: x0 + c * cell, y: y0 + r * cell }) };
}

function hexToRgb(hex: string, fallback: [number, number, number]): [number, number, number] {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return fallback;
  const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

let offscreen: HTMLCanvasElement | null = null;

/**
 * Tiny cells: one pixel per cell in an ImageData, scaled up with smoothing off.
 * O(cells) array writes instead of O(cells) canvas calls, so a 300×300 table stays smooth.
 */
function drawPixels(g: CanvasRenderingContext2D, t: TableShape, L: TableLayout, f: DPFrame, maxV: number) {
  const n = t.rows * t.cols;
  const pw = L.wrapped ? L.perRow : t.cols, ph = L.wrapped ? Math.ceil(t.cols / L.perRow) : t.rows;
  const img = new ImageData(pw, ph);
  const bg = hexToRgb(f.theme.bg, [255, 255, 255]);
  const empty = hexToRgb(f.theme.panel, [245, 246, 248]); // unfilled cells: faint, so the table's full extent shows
  const rgb = {
    filled: hexToRgb(DP_COLORS.filled, [59, 125, 216]), current: hexToRgb(DP_COLORS.current, [214, 69, 69]),
    dep: hexToRgb(DP_COLORS.dep, [227, 162, 26]), path: hexToRgb(DP_COLORS.path, [63, 158, 106]),
  };
  const st = f.state, value = st?.[VALUE], status = st?.[STATUS], mark = st?.[MARK];
  const d = img.data;
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / t.cols), c = i % t.cols;
    const px = L.wrapped ? i % L.perRow : c, py = L.wrapped ? Math.floor(i / L.perRow) : r;
    const m = mark ? mark[i] : 0, stt = status ? status[i] : 0;
    let col: [number, number, number] | null = null, a = 0;
    if (m === M_CURRENT) { col = rgb.current; a = 0.9; }
    else if (m === M_DEP) { col = rgb.dep; a = 0.8; }
    else if (stt === ON_PATH) { col = rgb.path; a = 0.75; }
    else if (stt === FILLED) { col = rgb.filled; a = value && maxV > 0 && Number.isFinite(value[i]) ? 0.12 + 0.6 * (Math.abs(value[i]) / maxV) : 0.14; }
    const o = (py * pw + px) * 4;
    for (let k = 0; k < 3; k++) d[o + k] = col ? Math.round(bg[k] * (1 - a) + col[k] * a) : empty[k];
    d[o + 3] = 255;
  }
  offscreen ??= document.createElement('canvas');
  offscreen.width = pw; offscreen.height = ph;
  offscreen.getContext('2d')!.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = false;
  g.drawImage(offscreen, L.x0, L.y0, pw * L.cell, ph * L.cell);
  g.imageSmoothingEnabled = true;
  g.strokeStyle = f.theme.line; g.lineWidth = 1;
  g.strokeRect(L.x0 - 0.5, L.y0 - 0.5, pw * L.cell + 1, ph * L.cell + 1);
  // the current cell may be a single pixel: ring it so it can be found
  if (mark) for (let i = 0; i < n; i++) if (mark[i] === M_CURRENT) {
    const p = L.pos(Math.floor(i / t.cols), i % t.cols);
    const cx = p.x + L.cell / 2, cy = p.y + L.cell / 2;
    g.strokeStyle = DP_COLORS.current; g.lineWidth = 2;
    g.beginPath(); g.arc(cx, cy, Math.max(5, L.cell), 0, Math.PI * 2); g.stroke();
    break;
  }
}

function arrow(g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, back: number) {
  const a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1);
  if (len < back * 2) return;
  const ex = x2 - Math.cos(a) * back, ey = y2 - Math.sin(a) * back;
  g.beginPath(); g.moveTo(x1 + Math.cos(a) * back, y1 + Math.sin(a) * back); g.lineTo(ex, ey); g.stroke();
  g.beginPath(); g.moveTo(ex, ey);
  g.lineTo(ex - 7 * Math.cos(a - 0.45), ey - 7 * Math.sin(a - 0.45));
  g.lineTo(ex - 7 * Math.cos(a + 0.45), ey - 7 * Math.sin(a + 0.45));
  g.closePath(); g.fill();
}

export const dpRenderer: Renderer<DPFrame> = {
  draw(g, w, h, f) {
    g.clearRect(0, 0, w, h);
    const t = f.shape;
    if (!t || w === 0) return;
    const L = layoutTable(t, w, h, g);
    const s = L.cell, n = t.rows * t.cols;
    const st = f.state;
    const value = st?.[VALUE], status = st?.[STATUS], mark = st?.[MARK], visits = st?.[VISITS];
    const big = s >= 18, heat = s < 14;

    let maxV = 0;
    if (heat && value) for (let i = 0; i < n; i++) if (Number.isFinite(value[i]) && Math.abs(value[i]) > maxV) maxV = Math.abs(value[i]);

    // headers
    if (L.headerH > 0) {
      g.fillStyle = f.theme.muted; g.font = '11px system-ui, sans-serif'; g.textBaseline = 'middle';
      g.textAlign = 'center';
      t.colLabels?.forEach((lab, c) => { if (s >= 14 || c % Math.ceil(14 / s) === 0) g.fillText(lab, L.x0 + c * s + s / 2, L.y0 - 9); });
      g.textAlign = 'right';
      t.rowLabels?.forEach((lab, r) => { if (s >= 12 || r % Math.ceil(12 / s) === 0) g.fillText(lab, L.x0 - 6, L.y0 + r * s + s / 2); });
      g.textAlign = 'left';
      if (t.colTitle) g.fillText(`${t.colTitle} →`, L.x0, L.y0 - 26);
      if (t.rowTitle) g.fillText(`${t.rowTitle} ↓`, Math.max(2, L.x0 - L.headerW + 2), L.y0 - 26);
    }

    if (s < 6) { drawPixels(g, t, L, f, maxV); return; }

    // cells
    const gap = 1;
    let cur = -1;
    const deps: number[] = [];
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / t.cols), c = i % t.cols;
      const { x, y } = L.pos(r, c);
      const stt = status ? status[i] : 0, m = mark ? mark[i] : 0;
      if (m === M_CURRENT) cur = i; else if (m === M_DEP) deps.push(i);
      let fill: string | null = null, alpha = 1;
      if (m === M_CURRENT) { fill = DP_COLORS.current; alpha = 0.3; }
      else if (m === M_DEP) { fill = DP_COLORS.dep; alpha = 0.5; }
      else if (stt === ON_PATH) { fill = DP_COLORS.path; alpha = 0.45; }
      else if (stt === FILLED) {
        fill = DP_COLORS.filled;
        alpha = heat && value && maxV > 0 && Number.isFinite(value[i]) ? 0.12 + 0.6 * (Math.abs(value[i]) / maxV) : 0.14;
      }
      if (fill) { g.globalAlpha = alpha; g.fillStyle = fill; g.fillRect(x + gap, y + gap, s - gap, s - gap); g.globalAlpha = 1; }
      if (s >= 6) { g.strokeStyle = f.theme.line; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, s, s); }
    }
    if (cur >= 0) {
      const { x, y } = L.pos(Math.floor(cur / t.cols), cur % t.cols);
      g.strokeStyle = DP_COLORS.current; g.lineWidth = s >= 10 ? 2.5 : 1.5; g.strokeRect(x + 1, y + 1, s - 1, s - 1);
    }

    // values and small annotations
    if (big && value) {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const fs = Math.round(Math.min(14, s * 0.36));
      for (let i = 0; i < n; i++) {
        const { x, y } = L.pos(Math.floor(i / t.cols), i % t.cols);
        if (L.wrapped && s >= 30) { g.fillStyle = f.theme.muted; g.font = '9px system-ui, sans-serif'; g.textAlign = 'left'; g.fillText(t.colLabels?.[i] ?? String(i), x + 3, y + 7); g.textAlign = 'center'; }
        const txt = fmtVal(value[i]);
        if (txt) { g.fillStyle = f.theme.text; g.font = `${fs}px system-ui, sans-serif`; g.fillText(txt.length > 7 ? txt.slice(0, 6) + '…' : txt, x + s / 2, y + s / 2 + (L.wrapped && s >= 30 ? 3 : 0)); }
        const vis = visits ? visits[i] : 0;
        if (f.showVisits && vis > 1 && s >= 30) { g.fillStyle = f.theme.muted; g.font = '9px system-ui, sans-serif'; g.textAlign = 'right'; g.fillText(`×${vis}`, x + s - 3, y + s - 6); g.textAlign = 'center'; }
      }
    }

    // dependency arrows: where the current value comes from
    if (cur >= 0 && deps.length && s >= 14) {
      const c0 = L.pos(Math.floor(cur / t.cols), cur % t.cols);
      g.strokeStyle = DP_COLORS.dep; g.fillStyle = DP_COLORS.dep; g.lineWidth = 2;
      for (const d of deps) {
        const p = L.pos(Math.floor(d / t.cols), d % t.cols);
        arrow(g, p.x + s / 2, p.y + s / 2, c0.x + s / 2, c0.y + s / 2, Math.min(s * 0.35, 12));
      }
    }
  },
};
