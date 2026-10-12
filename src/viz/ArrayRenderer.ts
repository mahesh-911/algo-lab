import type { Step } from '../core/Step';
import type { Renderer } from './Renderer';

export interface ArrayFrame { values: ArrayLike<number>; last: Step<number> | undefined; done: boolean }

export const COLORS = {
  bar: '#8a94a6', done: '#3f9e6a', compare: '#e3a21a', swap: '#d64545', write: '#3b7dd8', pivot: '#8e44c9',
};

function highlights(s: Step<number> | undefined): [number, string][] {
  if (!s) return [];
  switch (s.type) {
    case 'compare': return [[s.i, COLORS.compare], [s.j, COLORS.compare]];
    case 'compareValue': return [[s.i, COLORS.compare]];
    case 'swap': return [[s.i, COLORS.swap], [s.j, COLORS.swap]];
    case 'write': return [[s.i, COLORS.write]];
    case 'mark': return [[s.i, COLORS.pivot]];
    default: return [];
  }
}

/**
 * Bars when N fits in the width; otherwise each pixel column shows the max of
 * the elements it covers, so cost is O(N + width) regardless of N.
 */
export const arrayRenderer: Renderer<ArrayFrame> = {
  draw(g, w, h, f) {
    g.clearRect(0, 0, w, h);
    const n = f.values.length;
    if (n === 0 || w === 0) return;
    let min = Infinity, max = -Infinity;
    for (let k = 0; k < n; k++) { const v = f.values[k]; if (v < min) min = v; if (v > max) max = v; }
    const lo = Math.min(0, min), span = Math.max(1, max - lo);
    const top = (v: number) => h - Math.max(1, ((v - lo) / span) * (h - 8));

    const fits = n <= w;
    const bw = w / n;
    const gap = fits && bw > 4 ? 1 : 0;
    const xOf = (i: number) => (fits ? i * bw : Math.floor((i * w) / n));
    const widthOf = fits ? Math.max(1, bw - gap) : 1;

    g.fillStyle = f.done ? COLORS.done : COLORS.bar;
    if (fits) {
      for (let i = 0; i < n; i++) { const y = top(f.values[i]); g.fillRect(i * bw, y, widthOf, h - y); }
    } else {
      for (let x = 0; x < w; x++) {
        const a = Math.floor((x * n) / w), b = Math.max(a + 1, Math.floor(((x + 1) * n) / w));
        let m = -Infinity;
        for (let k = a; k < b; k++) if (f.values[k] > m) m = f.values[k];
        const y = top(m);
        g.fillRect(x, y, 1, h - y);
      }
    }

    if (f.done) return;
    for (const [i, color] of highlights(f.last)) {
      if (i < 0 || i >= n) continue;
      const y = top(f.values[i]);
      g.fillStyle = color;
      g.fillRect(xOf(i), y, Math.max(widthOf, 2), h - y);
    }
  },
};
