import type { EventView } from '../../core/engine/EventTape';
import {
  A_ANSWER, A_MID, A_OUT, A_PROBED, AM_ANSWER, AM_DONE, AM_HI, AM_LO, AM_MID, AMARK, AMETA, AUX,
  P_KNOWN, P_MATCH, P_MISMATCH, P_PRE_I, P_PRE_K, PMARK, T_KNOWN, T_MATCH, T_MISMATCH, TFOUND,
  TM_I, TM_PHASH, TM_PRE, TM_SHIFT, TM_WHASH, TMARK, TMETA, type ArrayInput, type TextInput,
} from '../../core/search/types';
import type { Renderer } from '../Renderer';
import type { CanvasTheme } from '../useCanvasTheme';

export const SEARCH_COLORS = { match: '#3f9e6a', mismatch: '#d64545', known: '#3b7dd8', found: '#e3a21a', probe: '#d64545', answer: '#3f9e6a', range: '#3b7dd8' };

const show = (c: string) => (c === ' ' ? '␣' : c === '\n' ? '↵' : c === '\t' ? '⇥' : c);

function cellBox(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string | null, stroke: string, lineWidth = 1) {
  if (fill) { g.fillStyle = fill; g.fillRect(x, y, w, h); }
  g.strokeStyle = stroke; g.lineWidth = lineWidth;
  g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

// ---------------- Text ----------------
export interface TextFrame { input: TextInput; state: readonly Float64Array[] | null; event: EventView | undefined; algorithmId: string; theme: CanvasTheme }

export const textRenderer: Renderer<TextFrame> = {
  draw(g, w, h, f) {
    const { theme: th, input } = f, st = f.state;
    g.fillStyle = th.bg; g.fillRect(0, 0, w, h);
    if (!st) return;
    const { text, pattern } = input, n = text.length, m = pattern.length;
    const pad = 12, W = w - 2 * pad;
    const c = Math.max(20, Math.min(36, Math.floor(W / Math.min(n, 30))));
    const visible = Math.max(1, Math.floor(W / c));
    const shift = st[TMETA][TM_SHIFT], pre = st[TMETA][TM_PRE];
    const focus = shift >= 0 ? shift + m / 2 : 0;
    const start = n <= visible ? 0 : Math.max(0, Math.min(n - visible, Math.round(focus - visible / 2)));
    const count = Math.min(n, visible);
    const x0 = pad + (n <= visible ? (W - n * c) / 2 : 0);
    const xOf = (i: number) => x0 + (i - start) * c;
    let y = pad;

    // Minimap of the whole text: matches as ticks, the visible part as a frame.
    if (n > visible) {
      const mh = 10;
      g.fillStyle = th.panel; g.fillRect(pad, y, W, mh);
      g.fillStyle = SEARCH_COLORS.found;
      for (let i = 0; i < n; i++) if (st[TFOUND][i] > 0) g.fillRect(pad + (i / n) * W, y, Math.max(1, W / n), mh);
      if (shift >= 0) { g.fillStyle = th.text; g.fillRect(pad + (shift / n) * W, y, Math.max(2, (m / n) * W), mh); }
      g.strokeStyle = th.muted; g.lineWidth = 1;
      g.strokeRect(pad + (start / n) * W + 0.5, y + 0.5, Math.max(3, (count / n) * W) - 1, mh - 1);
      y += mh + 10;
    }

    // Index ruler.
    g.font = '10px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'bottom';
    g.fillStyle = th.muted;
    const every = c >= 30 ? 1 : c >= 22 ? 2 : 5;
    for (let i = start; i < start + count; i++) if (i % every === 0) g.fillText(String(i), xOf(i) + c / 2, y + 12);
    y += 14;

    // Text row.
    const fontPx = Math.round(c * 0.55);
    const charFont = `${fontPx}px ui-monospace, Consolas, monospace`;
    const lastI = st[TMETA][TM_I];
    g.textBaseline = 'middle';
    for (let i = start; i < start + count; i++) {
      const mk = st[TMARK][i];
      const fill = mk === T_MATCH ? SEARCH_COLORS.match : mk === T_MISMATCH ? SEARCH_COLORS.mismatch : mk === T_KNOWN ? SEARCH_COLORS.known : null;
      cellBox(g, xOf(i), y, c, c, fill, i === lastI ? th.text : th.line, i === lastI ? 2 : 1);
      if (st[TFOUND][i] > 0) { g.fillStyle = SEARCH_COLORS.found; g.fillRect(xOf(i) + 1, y + c - 5, c - 2, 4); }
      g.font = charFont; g.fillStyle = fill ? '#fff' : th.text;
      g.fillText(show(text[i]), xOf(i) + c / 2, y + c / 2 + 1);
    }
    if (start > 0) { g.fillStyle = th.muted; g.textAlign = 'right'; g.fillText('…', pad - 2, y + c / 2); g.textAlign = 'center'; }
    if (start + count < n) { g.fillStyle = th.muted; g.textAlign = 'left'; g.fillText('…', xOf(start + count) + 2, y + c / 2); g.textAlign = 'center'; }
    y += c + 8;

    // Pattern row, under its alignment (faded before the first alignment).
    const pShift = shift >= 0 ? shift : 0;
    g.globalAlpha = shift >= 0 ? 1 : 0.4;
    for (let j = 0; j < m; j++) {
      const i = pShift + j;
      if (i < start || i >= start + count) continue;
      const mk = st[PMARK][j];
      const fill = mk === P_MATCH ? SEARCH_COLORS.match : mk === P_MISMATCH ? SEARCH_COLORS.mismatch : mk === P_KNOWN ? SEARCH_COLORS.known : null;
      cellBox(g, xOf(i), y, c, c, fill ?? th.panel, th.muted);
      g.font = charFont; g.fillStyle = fill ? '#fff' : th.text;
      g.fillText(show(pattern[j]), xOf(i) + c / 2, y + c / 2 + 1);
    }
    g.globalAlpha = 1;
    y += c + 6;
    g.font = '12px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillStyle = th.muted;
    if (f.algorithmId === 'rabin-karp' && st[TMETA][TM_PHASH] >= 0) {
      const ph = st[TMETA][TM_PHASH], wh = st[TMETA][TM_WHASH];
      g.fillText(`pattern hash ${ph}   window hash ${wh < 0 ? '—' : wh}${wh === ph ? '   equal: check the characters' : ''}`, Math.max(pad, xOf(Math.max(pShift, start))), y);
      y += 20;
    }

    // KMP prefix table (and Horspool's per-position shifts), built during preprocessing.
    if ((f.algorithmId === 'kmp' || f.algorithmId === 'horspool') && m > 0) {
      y += 6;
      const tc = Math.max(18, Math.min(30, Math.floor(W / Math.max(m, 1))));
      g.fillStyle = th.muted; g.font = '12px system-ui, sans-serif';
      g.fillText(f.algorithmId === 'kmp' ? 'Prefix table: how much still matches after a mismatch' : 'Shift if the window ends in this character', pad, y);
      y += 18;
      const tx = (j: number) => pad + j * tc;
      const tFont = `${Math.round(tc * 0.55)}px ui-monospace, Consolas, monospace`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let j = 0; j < m && tx(j) + tc <= w; j++) {
        const mk = pre >= 0 ? st[PMARK][j] : 0;
        const fill = mk === P_PRE_I ? SEARCH_COLORS.mismatch : mk === P_PRE_K ? SEARCH_COLORS.known : null;
        cellBox(g, tx(j), y, tc, tc, fill ?? th.panel, th.muted);
        g.font = tFont; g.fillStyle = fill ? '#fff' : th.text;
        g.fillText(show(pattern[j]), tx(j) + tc / 2, y + tc / 2 + 1);
        const v = st[AUX][j];
        cellBox(g, tx(j), y + tc, tc, tc, null, th.line);
        g.fillStyle = v < 0 ? th.muted : th.text;
        g.fillText(v < 0 ? (f.algorithmId === 'horspool' && j === m - 1 ? '–' : '') : String(v), tx(j) + tc / 2, y + tc * 1.5 + 1);
      }
    }
  },
};

// ---------------- Array ----------------
export interface ArrayFrame { input: ArrayInput; state: readonly Float64Array[] | null; event: EventView | undefined; theme: CanvasTheme }

export const arrayRenderer: Renderer<ArrayFrame> = {
  draw(g, w, h, f) {
    const { theme: th, input } = f, st = f.state;
    g.fillStyle = th.bg; g.fillRect(0, 0, w, h);
    if (!st) return;
    const v = input.values, n = v.length, pad = 12, W = w - 2 * pad;
    const lo = st[AMETA][AM_LO], hi = st[AMETA][AM_HI], mid = st[AMETA][AM_MID], answer = st[AMETA][AM_ANSWER], done = st[AMETA][AM_DONE] === 1;
    g.font = '13px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillStyle = th.text;
    g.fillText(`Target ${input.target.toLocaleString()}`, pad, pad);
    if (lo >= 0) { g.fillStyle = th.muted; g.fillText(`${Math.max(0, hi - lo).toLocaleString()} candidate${hi - lo === 1 ? '' : 's'} left`, pad + 120, pad); }
    const top = pad + 30, H = h - top - pad;
    const inRange = (i: number) => lo >= 0 && i >= lo && i < hi;
    const colour = (i: number) => {
      const mk = st[AMARK][i];
      return mk === A_ANSWER ? SEARCH_COLORS.answer : mk === A_MID ? SEARCH_COLORS.probe : mk === A_PROBED ? '#e3a21a' : mk === A_OUT ? null : inRange(i) ? 'range' : 'none';
    };

    const slots = n + 1; // one spare slot for "past the end" answers
    const minCell = 34;
    const perRow = Math.max(1, Math.floor(W / minCell));
    const rows = Math.ceil(slots / perRow);
    const boxMode = rows * 64 <= H;
    if (boxMode) {
      const cols = Math.min(slots, perRow);
      const cell = Math.min(60, Math.floor(W / cols));
      const x0 = pad + (W - cols * cell) / 2;
      const pos = (i: number) => ({ x: x0 + (i % cols) * cell, y: top + 14 + Math.floor(i / cols) * 64 });
      g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let i = 0; i < n; i++) {
        const { x, y } = pos(i), col = colour(i);
        const fill = col === null ? th.panel : col === 'range' ? 'rgba(59,125,216,.12)' : col === 'none' ? null : col;
        cellBox(g, x + 1, y, cell - 2, cell - 2 > 40 ? 40 : cell - 2, fill, col === 'range' ? SEARCH_COLORS.range : th.line);
        const bh = Math.min(40, cell - 2);
        g.font = `${Math.min(14, Math.floor(cell / 3))}px ui-monospace, Consolas, monospace`;
        g.fillStyle = col === null ? th.muted : fill && col !== 'range' ? '#fff' : th.text;
        g.fillText(String(v[i]), x + cell / 2, y + bh / 2 + 1);
        g.font = '10px system-ui, sans-serif'; g.fillStyle = th.muted;
        g.fillText(String(i), x + cell / 2, y + bh + 8);
        const tag = i === mid ? 'mid' : i === lo && inRange(i) ? 'lo' : '';
        if (tag) { g.fillStyle = i === mid ? SEARCH_COLORS.probe : SEARCH_COLORS.range; g.fillText(tag, x + cell / 2, y - 8); }
      }
      if (done && answer === n) {
        const { x, y } = pos(n);
        g.setLineDash([4, 3]); cellBox(g, x + 1, y, cell - 2, Math.min(40, cell - 2), null, SEARCH_COLORS.answer, 2); g.setLineDash([]);
        g.font = '10px system-ui, sans-serif'; g.fillStyle = SEARCH_COLORS.answer;
        g.fillText('n', x + cell / 2, y + Math.min(40, cell - 2) / 2);
        g.fillStyle = th.muted; g.fillText(String(n), x + cell / 2, y + Math.min(40, cell - 2) + 8);
      }
      return;
    }

    // Bars: height by value; several elements may share a pixel column.
    const min = v[0], max = v[n - 1], span = Math.max(1, max - min);
    const barTop = top + 6, barH = H - 22;
    const yOf = (x: number) => barTop + barH - ((x - min) / span) * (barH - 4) - 4;
    const cols = Math.max(1, Math.floor(W));
    for (let px = 0; px < cols; px++) {
      const a = Math.floor((px / cols) * n), b = Math.max(a + 1, Math.floor(((px + 1) / cols) * n));
      let best: string | null | 'range' | 'none' = 'none', rank = -1;
      for (let i = a; i < b && i < n; i++) {
        const col = colour(i);
        const r = col === SEARCH_COLORS.answer ? 5 : col === SEARCH_COLORS.probe ? 4 : col === '#e3a21a' ? 3 : col === 'range' ? 2 : col === 'none' ? 1 : 0;
        if (r > rank) { rank = r; best = col; }
      }
      const val = v[Math.min(n - 1, b - 1)];
      g.fillStyle = best === null ? th.line : best === 'range' ? SEARCH_COLORS.range : best === 'none' ? th.muted : best;
      if (best === 'range') g.globalAlpha = 0.55;
      const y = yOf(val);
      g.fillRect(pad + px, y, 1, barTop + barH - y);
      g.globalAlpha = 1;
    }
    // highlighted columns get a marker so single elements stay visible
    for (const [i, col] of [[mid, SEARCH_COLORS.probe], [answer, SEARCH_COLORS.answer]] as const) {
      if (i < 0 || i >= n) continue;
      const x = pad + (i / n) * W;
      g.fillStyle = col; g.beginPath(); g.moveTo(x, barTop + barH + 2); g.lineTo(x - 5, barTop + barH + 12); g.lineTo(x + 5, barTop + barH + 12); g.fill();
    }
    if (input.target >= min && input.target <= max) {
      const y = yOf(input.target);
      g.strokeStyle = th.text; g.setLineDash([5, 4]); g.lineWidth = 1;
      g.beginPath(); g.moveTo(pad, y + 0.5); g.lineTo(pad + W, y + 0.5); g.stroke(); g.setLineDash([]);
    }
  },
};
