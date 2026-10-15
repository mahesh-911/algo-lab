import { TREE_STRUCTURES } from '../../algorithms/tree';
import type { TreeParams, TreeStructure } from '../../algorithms/treeTypes';
import { Recorder } from '../engine/EventTape';
import { TREE_COUNTERS, type Op } from './types';

const byId = new Map(TREE_STRUCTURES.map((s) => [s.id, s]));
export const listTreeStructures = () => TREE_STRUCTURES;
export function getTreeStructure(id: string): TreeStructure {
  const s = byId.get(id);
  if (!s) throw new Error(`Unknown tree structure "${id}"`);
  return s;
}

export function traceTree(s: TreeStructure, ops: readonly Op[], p: TreeParams, maxEvents?: number) {
  const specs = s.specs(ops, p);
  const rec = new Recorder(specs, true, maxEvents);
  s.run(rec, ops, p);
  return { specs, tape: rec.finish(), state: rec.state };
}

export function countTree(s: TreeStructure, ops: readonly Op[], p: TreeParams) {
  const counters = new Float64Array(TREE_COUNTERS.names.length);
  const rec = new Recorder(s.specs(ops, p), false, Infinity, (k) => { const c = TREE_COUNTERS.counterOf[k]; if (c >= 0) counters[c]++; });
  s.run(rec, ops, p);
  return { counters, state: rec.state };
}

export function timeTree(s: TreeStructure, ops: readonly Op[], p: TreeParams): number {
  const rec = new Recorder(s.specs(ops, p), false);
  const t0 = performance.now();
  s.run(rec, ops, p);
  return performance.now() - t0;
}
