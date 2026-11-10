import { DSU_VARIANTS, runDSU } from '../../algorithms/dsu/variants';
import type { DSUVariant } from '../../algorithms/dsuTypes';
import { Recorder } from '../engine/EventTape';
import { DSU_COUNTERS, dsuSpecs, type DSUOp } from './types';

const byId = new Map(DSU_VARIANTS.map((v) => [v.id, v]));
export const listDSUVariants = () => DSU_VARIANTS;
export function getDSUVariant(id: string): DSUVariant {
  const v = byId.get(id);
  if (!v) throw new Error(`Unknown union-find variant "${id}"`);
  return v;
}

function check(n: number, ops: readonly DSUOp[]) {
  for (const o of ops) for (const x of o.b < 0 ? [o.a] : [o.a, o.b]) {
    if (!(Number.isInteger(x) && x >= 0 && x < n)) throw new Error(`Element ${x} is out of range (0 to ${n - 1}).`);
  }
}

export function traceDSU(v: DSUVariant, n: number, ops: readonly DSUOp[], maxEvents?: number) {
  check(n, ops);
  const specs = dsuSpecs(n);
  const rec = new Recorder(specs, true, maxEvents);
  runDSU(v, rec, n, ops);
  return { specs, tape: rec.finish(), state: rec.state };
}

export function countDSU(v: DSUVariant, n: number, ops: readonly DSUOp[], onEvent?: (kind: number) => void) {
  check(n, ops);
  const counters = new Float64Array(DSU_COUNTERS.names.length);
  const rec = new Recorder(dsuSpecs(n), false, Infinity, (k) => { const c = DSU_COUNTERS.counterOf[k]; if (c >= 0) counters[c]++; onEvent?.(k); });
  runDSU(v, rec, n, ops);
  return { counters, state: rec.state };
}

export function timeDSU(v: DSUVariant, n: number, ops: readonly DSUOp[]): number {
  const rec = new Recorder(dsuSpecs(n), false);
  const t0 = performance.now();
  runDSU(v, rec, n, ops);
  return performance.now() - t0;
}
