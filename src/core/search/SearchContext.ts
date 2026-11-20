import type { Recorder } from '../engine/EventTape';
import {
  A_ANSWER, A_MID, A_NONE, A_OUT, A_PROBED, AM_ANSWER, AM_DONE, AM_FOUND, AM_HI, AM_LO, AM_MID, AMARK, AMETA,
  AUX, P_KNOWN, P_MATCH, P_MISMATCH, P_NONE, P_PRE_I, P_PRE_K, PMARK, SEV, T_KNOWN, T_MATCH, T_MISMATCH, T_NONE, TFOUND,
  TM_DONE, TM_I, TM_J, TM_MATCHES, TM_PHASH, TM_PRE, TM_SHIFT, TM_WHASH, TMARK, TMETA,
} from './types';

/** Array search primitives. Reading a value is free; comparing it with the target is the counted step. */
export interface ArrayCtx {
  /** The pseudocode line the next steps come from. */
  line(n: number): void;
  readonly n: number;
  readonly target: number;
  /** Peek without counting (for the answer's bookkeeping, never for decisions). */
  value(i: number): number;
  /** Compare values[i] with the target: negative if smaller, 0 if equal, positive if larger. */
  probe(i: number): number;
  /** The candidates are now [lo, hi). */
  range(lo: number, hi: number): void;
  answer(index: number, present: boolean): void;
}

export function createArrayCtx(rec: Recorder, values: readonly number[], target: number): ArrayCtx {
  const s = rec.state, n = values.length;
  let lastMid = -1;
  const mark = (i: number, m: number) => { if (s[AMARK][i] !== m) rec.write(AMARK, i, m); };
  return {
    line: (n: number) => rec.line(n),
    n, target,
    value: (i) => values[i],
    probe(i) {
      const d = values[i] - target, sign = d < 0 ? -1 : d > 0 ? 1 : 0;
      rec.event(SEV.probe, i, sign, 0, values[i]);
      if (lastMid >= 0 && s[AMARK][lastMid] === A_MID) mark(lastMid, A_PROBED);
      mark(i, A_MID);
      rec.write(AMETA, AM_MID, i);
      lastMid = i;
      return sign;
    },
    range(lo, hi) {
      rec.event(SEV.range, lo, hi);
      for (let i = 0; i < n; i++) if ((i < lo || i >= hi) && s[AMARK][i] === A_NONE) mark(i, A_OUT);
      rec.write(AMETA, AM_LO, lo);
      rec.write(AMETA, AM_HI, hi);
    },
    answer(index, present) {
      rec.event(SEV.answer, index, present ? 1 : 0);
      if (index >= 0 && index < n) mark(index, A_ANSWER);
      rec.write(AMETA, AM_ANSWER, index);
      rec.write(AMETA, AM_FOUND, present ? 1 : 0);
      rec.write(AMETA, AM_DONE, 1);
    },
  };
}

/** Text search primitives. Every character comparison is one event, so the counts are exact. */
export interface TextCtx {
  /** The pseudocode line the next steps come from. */
  line(n: number): void;
  readonly n: number;
  readonly m: number;
  readonly text: string;
  readonly pattern: string;
  /** Preprocessing: compare pattern[i] with pattern[k]. */
  preCompare(i: number, k: number): boolean;
  /** Preprocessing: record a table value for pattern position i. */
  preSet(i: number, value: number): void;
  preDone(): void;
  /** Put the pattern under text[shift]; the first `known` characters are known to match without comparing. */
  align(shift: number, known?: number, decidingChar?: number): void;
  /** Compare text[i] with pattern[j]. */
  compare(i: number, j: number): boolean;
  hash(shift: number, kind: 0 | 1 | 2, position: number, value: number): void;
  spurious(shift: number): void;
  found(shift: number): void;
  done(): void;
}

export function createTextCtx(rec: Recorder, text: string, pattern: string): TextCtx {
  const s = rec.state, n = text.length, m = pattern.length;
  const textMarked: number[] = [];
  let shift = -1, matches = 0, preI = -1, preK = -1;
  const tmark = (i: number, v: number) => { if (s[TMARK][i] !== v) { rec.write(TMARK, i, v); if (v !== T_NONE) textMarked.push(i); } };
  const pmark = (j: number, v: number) => { if (s[PMARK][j] !== v) rec.write(PMARK, j, v); };
  const clearPattern = () => { for (let j = 0; j < m; j++) pmark(j, P_NONE); };
  return {
    line: (n: number) => rec.line(n),
    n, m, text, pattern,
    preCompare(i, k) {
      const eq = pattern[i] === pattern[k];
      rec.event(SEV.preCmp, i, k, eq ? 1 : 0);
      if (preI >= 0 && preI !== i && preI !== k) pmark(preI, P_NONE);
      if (preK >= 0 && preK !== i && preK !== k) pmark(preK, P_NONE);
      pmark(i, P_PRE_I);
      pmark(k, P_PRE_K);
      preI = i; preK = k;
      rec.write(TMETA, TM_PRE, i);
      return eq;
    },
    preSet(i, value) {
      rec.event(SEV.preSet, i, 0, 0, value);
      rec.write(AUX, i, value);
      rec.write(TMETA, TM_PRE, i);
    },
    preDone() {
      rec.event(SEV.preDone);
      clearPattern();
      preI = preK = -1;
      rec.write(TMETA, TM_PRE, -1);
    },
    align(next, known = 0, decidingChar = -1) {
      rec.event(SEV.align, next, known, shift, decidingChar);
      while (textMarked.length) { const i = textMarked.pop()!; if (s[TMARK][i] !== T_NONE) rec.write(TMARK, i, T_NONE); }
      clearPattern();
      for (let j = 0; j < known; j++) { tmark(next + j, T_KNOWN); pmark(j, P_KNOWN); }
      shift = next;
      rec.write(TMETA, TM_SHIFT, next);
      rec.write(TMETA, TM_I, -1);
      rec.write(TMETA, TM_J, -1);
    },
    compare(i, j) {
      const eq = text[i] === pattern[j];
      rec.event(SEV.cmp, i, j, eq ? 1 : 0);
      tmark(i, eq ? T_MATCH : T_MISMATCH);
      pmark(j, eq ? P_MATCH : P_MISMATCH);
      rec.write(TMETA, TM_I, i);
      rec.write(TMETA, TM_J, j);
      return eq;
    },
    hash(at, kind, position, value) {
      rec.event(SEV.hash, at, kind, position, value);
      rec.write(TMETA, kind === 0 ? TM_PHASH : TM_WHASH, value);
    },
    spurious(at) { rec.event(SEV.spurious, at); },
    found(at) {
      rec.event(SEV.found, at);
      for (let j = 0; j < m; j++) rec.write(TFOUND, at + j, s[TFOUND][at + j] + 1);
      rec.write(TMETA, TM_MATCHES, ++matches);
    },
    done() {
      rec.event(SEV.done, matches);
      rec.write(TMETA, TM_DONE, 1);
      if (s[TMETA][TM_MATCHES] < 0) rec.write(TMETA, TM_MATCHES, 0);
    },
  };
}
