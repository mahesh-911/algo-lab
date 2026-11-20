import {
  M_BEST_I, M_BEST_J, M_CMP_I, M_CMP_J, M_CURRENT, M_DELTA, M_SPLIT, META, P_CMP, P_RANGE, P_STRIP, PMARK, C_DONE, CSTATE,
  type CallInfo, type PointsInput,
} from '../../core/dc/types';
import type { Renderer } from '../Renderer';
import type { CanvasTheme } from '../useCanvasTheme';

export const DC_COLORS = { range: '#3b7dd8', strip: '#e3a21a', compare: '#d64545', best: '#3f9e6a', split: '#7a5af8' };

// ---------------- Closest pair: the points ----------------
export interface PointsFrame { input: PointsInput; state: readonly Float64Array[] | null; theme: CanvasTheme }

export const pointsRenderer: Renderer<PointsFrame> = {
  draw(g, w, h, f) {
    const { theme: th, input } = f, st = f.state;
    g.fillStyle = th.bg; g.fillRect(0, 0, w, h);
    const { xs, ys } = input, n = xs.length;
    if (!n) return;
    const pad = 20;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < n; i++) { minX = Math.min(minX, xs[i]); maxX = Math.max(maxX, xs[i]); minY = Math.min(minY, ys[i]); maxY = Math.max(maxY, ys[i]); }
    const span = Math.max(maxX - minX, maxY - minY, 1e-9);
    const s = Math.min((w - 2 * pad) / span, (h - 2 * pad) / span);
    const ox = (w - span * s) / 2 - minX * s, oy = (h + span * s) / 2 + minY * s; // y up
    const X = (x: number) => ox + x * s, Y = (y: number) => oy - y * s;
    const r = Math.max(2, Math.min(5, 400 / Math.sqrt(n) / 8));
    if (st) {
      // the strip around the dividing line, and the line itself
      const split = st[META][M_SPLIT], delta = st[META][M_DELTA];
      if (split >= 0 && delta > 0 && Number.isFinite(delta)) {
        g.fillStyle = 'rgba(227,162,26,.14)';
        g.fillRect(X(split - delta), 0, 2 * delta * s, h);
      }
      if (split >= 0) {
        g.strokeStyle = DC_COLORS.split; g.setLineDash([6, 4]); g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(X(split) + 0.5, 0); g.lineTo(X(split) + 0.5, h); g.stroke(); g.setLineDash([]);
      }
      const line = (i: number, j: number, color: string, width: number) => {
        if (i < 0 || j < 0) return;
        g.strokeStyle = color; g.lineWidth = width;
        g.beginPath(); g.moveTo(X(xs[i]), Y(ys[i])); g.lineTo(X(xs[j]), Y(ys[j])); g.stroke();
      };
      line(st[META][M_CMP_I], st[META][M_CMP_J], DC_COLORS.compare, 1.5);
      line(st[META][M_BEST_I], st[META][M_BEST_J], DC_COLORS.best, 3);
    }
    for (let i = 0; i < n; i++) {
      const m = st ? st[PMARK][i] : P_RANGE;
      g.globalAlpha = m === 0 ? 0.25 : 1;
      g.fillStyle = m === P_CMP ? DC_COLORS.compare : m === P_STRIP ? DC_COLORS.strip : m === P_RANGE ? DC_COLORS.range : th.muted;
      g.beginPath(); g.arc(X(xs[i]), Y(ys[i]), m === P_CMP ? r + 1.5 : r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    if (st && st[META][M_BEST_I] >= 0) {
      for (const k of [M_BEST_I, M_BEST_J]) {
        const i = st[META][k];
        g.strokeStyle = DC_COLORS.best; g.lineWidth = 2;
        g.beginPath(); g.arc(X(xs[i]), Y(ys[i]), r + 4, 0, Math.PI * 2); g.stroke();
      }
    }
  },
};

// ---------------- Strassen: the current call's matrices ----------------
export interface MatrixFrame { calls: readonly CallInfo[]; state: readonly Float64Array[] | null; theme: CanvasTheme }

export const matrixRenderer: Renderer<MatrixFrame> = {
  draw(g, w, h, f) {
    const { theme: th, calls } = f, st = f.state;
    g.fillStyle = th.bg; g.fillRect(0, 0, w, h);
    if (!st || !calls.length) return;
    const cur = Math.max(0, st[META][M_CURRENT] >= 0 ? st[META][M_CURRENT] : 0);
    const call = calls[cur], m = call.matrices;
    g.textBaseline = 'top'; g.textAlign = 'left'; g.fillStyle = th.text; g.font = '600 14px system-ui, sans-serif';
    g.fillText(`${call.role}   (${call.size}×${call.size}, depth ${call.depth})`, 14, 12);
    if (!m) {
      g.font = '13px system-ui, sans-serif'; g.fillStyle = th.muted;
      g.fillText('Matrices are drawn for n ≤ 8. Switch to the recursion tree to follow the calls.', 14, 40);
      return;
    }
    const done = st[CSTATE][cur] === C_DONE, n = m.n;
    const gap = 40, labelH = 24, avail = Math.min((w - 28 - 2 * gap - 40) / 3, h - 90);
    const cell = Math.max(10, Math.min(64, avail / n)), size = cell * n;
    const x0 = 14, y0 = 46 + labelH;
    const grid = (vals: number[] | null, x: number, title: string, quadrants: boolean) => {
      g.font = '600 13px system-ui, sans-serif'; g.fillStyle = th.muted; g.textAlign = 'left';
      g.fillText(title, x, y0 - labelH + 4);
      const h2 = n / 2, tint = ['rgba(59,125,216,.12)', 'rgba(227,162,26,.14)', 'rgba(63,158,106,.14)', 'rgba(122,90,248,.13)'];
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const cx = x + j * cell, cy = y0 + i * cell;
        g.fillStyle = quadrants && n > 1 ? tint[(i >= h2 ? 2 : 0) + (j >= h2 ? 1 : 0)] : th.panel;
        g.fillRect(cx, cy, cell, cell);
        g.strokeStyle = th.line; g.lineWidth = 1; g.strokeRect(cx + 0.5, cy + 0.5, cell - 1, cell - 1);
        if (vals) {
          g.fillStyle = th.text; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.font = `${Math.max(9, Math.min(14, cell * 0.36))}px ui-monospace, Consolas, monospace`;
          const v = vals[i * n + j];
          g.fillText(Number.isInteger(v) ? String(v) : v.toFixed(1), cx + cell / 2, cy + cell / 2 + 0.5);
          g.textBaseline = 'top'; g.textAlign = 'left';
        }
      }
      if (quadrants && n > 1) {
        g.strokeStyle = th.text; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(x + size / 2, y0); g.lineTo(x + size / 2, y0 + size); g.moveTo(x, y0 + size / 2); g.lineTo(x + size, y0 + size / 2); g.stroke();
      }
    };
    const leaf = !calls.some((c) => c.parent === cur);
    grid(m.a, x0, 'A (this call)', !leaf);
    g.fillStyle = th.muted; g.font = '20px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('×', x0 + size + gap / 2, y0 + size / 2);
    grid(m.b, x0 + size + gap, 'B (this call)', !leaf);
    g.fillStyle = th.muted; g.font = '20px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('=', x0 + 2 * size + 1.5 * gap, y0 + size / 2);
    grid(done ? m.c : null, x0 + 2 * size + 2 * gap, done ? 'C, returned' : 'C, waiting for the 7 products', false);
    g.textAlign = 'left'; g.textBaseline = 'top'; g.font = '12px system-ui, sans-serif'; g.fillStyle = th.muted;
    g.fillText(leaf ? 'Small enough: multiplied directly.' : 'Coloured quadrants: A₁₁ A₁₂ / A₂₁ A₂₂, the same for B. The seven products combine sums of them.', x0, y0 + size + 14);
  },
};
