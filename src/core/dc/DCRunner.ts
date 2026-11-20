import { DC_ALGORITHMS } from '../../algorithms/dc';
import type { AnyDCAlgorithm, DCAlgorithm } from '../../algorithms/dcTypes';
import { Recorder } from '../engine/EventTape';
import { createDCCtx } from './DCContext';
import { dcSpecs, MAX_DIGITS, MAX_MATRIX_N, MAX_POINTS, META, M_ADDS, M_DISTS, M_MULS, type DCInput } from './types';

const byId = new Map(DC_ALGORITHMS.map((a) => [a.id, a]));
export const listDCAlgorithms = () => DC_ALGORITHMS;
export function getDCAlgorithm(id: string): AnyDCAlgorithm {
  const a = byId.get(id);
  if (!a) throw new Error(`Unknown divide-and-conquer algorithm "${id}"`);
  return a;
}

function check(algo: AnyDCAlgorithm, input: DCInput) {
  if (algo.kind !== input.kind) throw new Error(`${algo.name} needs ${algo.kind === 'numbers' ? 'two numbers' : algo.kind === 'matrices' ? 'two matrices' : 'points'}.`);
  if (input.kind === 'numbers' && (input.x.length > MAX_DIGITS || input.y.length > MAX_DIGITS)) throw new Error(`Numbers are limited to ${MAX_DIGITS} digits here.`);
  if (input.kind === 'matrices') {
    if (input.n > MAX_MATRIX_N || (input.n & (input.n - 1)) !== 0) throw new Error(`Matrix size must be a power of 2 up to ${MAX_MATRIX_N}.`);
    if (input.a.length !== input.n * input.n || input.b.length !== input.n * input.n) throw new Error('The matrices must be n × n.');
  }
  if (input.kind === 'points' && (input.xs.length < 2 || input.xs.length > MAX_POINTS)) throw new Error(`Use between 2 and ${MAX_POINTS} points.`);
}

const pointCount = (input: DCInput) => (input.kind === 'points' ? input.xs.length : 0);

function runOn(algo: AnyDCAlgorithm, rec: Recorder, input: DCInput) {
  const ctx = createDCCtx(rec);
  const result = (algo as DCAlgorithm<DCInput['kind']>).run(ctx, input as never);
  return { ctx, result };
}

/** Two passes: a quick unrecorded run counts the calls, so the traced run can size its state exactly. */
export function traceDC(algo: AnyDCAlgorithm, input: DCInput, maxEvents?: number) {
  check(algo, input);
  const dry = runOn(algo, new Recorder(dcSpecs(0, pointCount(input)), false), input);
  const specs = dcSpecs(dry.ctx.calls.length, pointCount(input));
  const rec = new Recorder(specs, true, maxEvents);
  const { ctx, result } = runOn(algo, rec, input);
  return { specs, tape: rec.finish(), state: rec.state, calls: ctx.calls, result };
}

/** Counting run: no recording; the totals come from the final state. */
export function countDC(algo: AnyDCAlgorithm, input: DCInput) {
  check(algo, input);
  const rec = new Recorder(dcSpecs(0, pointCount(input)), false);
  const { ctx, result } = runOn(algo, rec, input);
  return { calls: ctx.calls, result, ...totals(rec.state) };
}

/** Totals after a run: read from the state's running counters. */
export function totals(state: readonly Float64Array[]) {
  const m = state[META], n = (k: number) => Math.max(0, m[k]);
  return { muls: n(M_MULS), adds: n(M_ADDS), dists: n(M_DISTS) };
}
