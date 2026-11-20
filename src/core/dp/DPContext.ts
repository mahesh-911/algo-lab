import type { Recorder } from '../engine/EventTape';
import { ANSWER, DEV, EMPTY, FILLED, M_CURRENT, M_DEP, M_NONE, MARK, ON_PATH, STATUS, VALUE, VISITS, type TableShape } from './types';

/**
 * The only way a DP algorithm touches its table. Every action records an event plus the
 * exact state writes. Reading a dependency goes through lookup(), so every use of a stored
 * subproblem is visible and counted.
 */
export interface DPCtx {
  /** The pseudocode line the next steps come from. */
  line(n: number): void;
  readonly rows: number;
  readonly cols: number;
  /** Start computing cell (r, c). In recursive algorithms this is one call. */
  call(r: number, c: number): void;
  /** Read a filled cell as a dependency of the current one. */
  lookup(r: number, c: number): number;
  /** Is (r, c) already computed? Free to ask; use hit() when reusing it. */
  known(r: number, c: number): boolean;
  /** Reuse a memoized value instead of recomputing it. */
  hit(r: number, c: number): number;
  /** Store the value of (r, c); `choice` is algorithm-specific (which case won). */
  fill(r: number, c: number, value: number, choice?: number): void;
  /** Return to (r, c) after recursive calls (doesn't count as a new call). */
  focus(r: number, c: number): void;
  /** Value at (r, c) without recording (only for traceback decisions on the finished table). */
  peek(r: number, c: number): number;
  trace(r: number, c: number): void;
  answer(item: number): void;
}

export function createDPCtx(t: TableShape, rec: Recorder): DPCtx {
  const s = rec.state;
  const at = (r: number, c: number) => {
    if (r < 0 || r >= t.rows || c < 0 || c >= t.cols) throw new Error(`Cell (${r}, ${c}) is outside the ${t.rows}×${t.cols} table`);
    return r * t.cols + c;
  };
  const marked: number[] = [];
  const clearMarks = () => { for (const i of marked) if (s[MARK][i] !== M_NONE) rec.write(MARK, i, M_NONE); marked.length = 0; };
  const mark = (i: number, m: number) => { if (s[MARK][i] !== m) rec.write(MARK, i, m); marked.push(i); };
  const bump = (i: number) => rec.write(VISITS, i, s[VISITS][i] + 1);

  return {
    line: (n: number) => rec.line(n),
    rows: t.rows,
    cols: t.cols,
    call(r, c) {
      const i = at(r, c);
      rec.event(DEV.call, r, c);
      clearMarks(); mark(i, M_CURRENT); bump(i);
    },
    lookup(r, c) {
      const i = at(r, c);
      if (s[STATUS][i] === EMPTY) throw new Error(`Looked up cell (${r}, ${c}) before it was computed`);
      rec.event(DEV.lookup, r, c, 0, s[VALUE][i]);
      if (s[MARK][i] !== M_CURRENT) mark(i, M_DEP);
      bump(i);
      return s[VALUE][i];
    },
    known: (r, c) => s[STATUS][at(r, c)] !== EMPTY,
    hit(r, c) {
      const i = at(r, c);
      rec.event(DEV.hit, r, c, 0, s[VALUE][i]);
      clearMarks(); mark(i, M_CURRENT);
      return s[VALUE][i];
    },
    fill(r, c, value, choice = -1) {
      const i = at(r, c);
      rec.event(DEV.fill, r, c, choice, value);
      rec.write(VALUE, i, value);
      if (s[STATUS][i] === EMPTY) rec.write(STATUS, i, FILLED);
    },
    focus(r, c) {
      const i = at(r, c);
      rec.event(DEV.focus, r, c);
      clearMarks(); mark(i, M_CURRENT);
    },
    peek: (r, c) => s[VALUE][at(r, c)],
    trace(r, c) {
      const i = at(r, c);
      rec.event(DEV.trace, r, c);
      clearMarks();
      rec.write(STATUS, i, ON_PATH);
      mark(i, M_CURRENT);
    },
    answer(item) {
      const k = s[ANSWER][0];
      if (k + 1 >= s[ANSWER].length) throw new Error('Answer is longer than its declared capacity');
      rec.event(DEV.answer, item, k);
      rec.write(ANSWER, k + 1, item);
      rec.write(ANSWER, 0, k + 1);
    },
  };
}
