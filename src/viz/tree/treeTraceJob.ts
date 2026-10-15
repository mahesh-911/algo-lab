import { EventTape, initialState, Recorder, type EventTapeData } from '../../core/engine/EventTape';
import { buildEventCheckpoints, type EventCheckpoints } from '../../core/engine/EventTimeline';
import { binaryHeight, btreeWalk } from '../../core/tree/inspect';
import { generateOps } from '../../core/tree/ops';
import { getTreeStructure, timeTree, traceTree } from '../../core/tree/TreeRunner';
import { C_BORROWS, C_COMPARES, C_MERGES, C_ROTATIONS, C_SPLITS, C_VISITS, MAX_TREE_OPS, TEV, TREE_COUNTERS, type Op } from '../../core/tree/types';

export type TreeSource =
  | { kind: 'generated'; generatorId: string; n: number; seed: number }
  | { kind: 'custom'; ops: Op[]; version: number };

export interface TreeTraceRequest { type: 'trace'; id: number; structureId: string; source: TreeSource; t: number }
export interface TreeCompareRequest { type: 'compare'; id: number; source: TreeSource }
export type TreeRequest = TreeTraceRequest | TreeCompareRequest;

export type TreeTraceResult =
  | { type: 'trace'; id: number; ok: true; ops: Op[]; tape: EventTapeData; checkpoints: EventCheckpoints; opStarts: Int32Array; opResults: Int8Array; summary: string[]; wallMs: number }
  | { type: 'trace'; id: number; ok: false; error: string; ops?: Op[] };

export interface CompareRow {
  label: string; height: number; visits: number; maxVisits: number; comparisons: number;
  rotations: number; splits: number; mergesBorrows: number; wallMs: number;
}
export type TreeCompareResult = { type: 'compare'; id: number; ok: true; rows: CompareRow[]; ops: number } | { type: 'compare'; id: number; ok: false; error: string };

export function resolveOps(source: TreeSource): Op[] {
  const ops = source.kind === 'custom' ? source.ops : generateOps(source.generatorId, source.n, source.seed);
  if (ops.length > MAX_TREE_OPS) throw new Error(`Too many operations (${ops.length}); the limit is ${MAX_TREE_OPS}.`);
  return ops;
}

export function runTreeTrace(req: TreeTraceRequest): TreeTraceResult {
  let ops: Op[] | undefined;
  try {
    ops = resolveOps(req.source);
    const s = getTreeStructure(req.structureId);
    const p = { t: req.t };
    const { specs, tape, state } = traceTree(s, ops, p);
    const T = new EventTape(tape);
    const checkpoints = buildEventCheckpoints(initialState(specs), T, TREE_COUNTERS);
    const opStarts = new Int32Array(ops.length).fill(-1), opResults = new Int8Array(ops.length).fill(-1);
    for (let k = 0; k < T.length; k++) {
      if (tape.kind[k] === TEV.opStart) opStarts[tape.a[k]] = k;
      else if (tape.kind[k] === TEV.opEnd) opResults[tape.a[k]] = tape.b[k];
    }
    return { type: 'trace', id: req.id, ok: true, ops, tape, checkpoints, opStarts, opResults, summary: s.summarize(ops, state, p), wallMs: timeTree(s, ops, p) };
  } catch (err) {
    return { type: 'trace', id: req.id, ok: false, error: err instanceof Error ? err.message : String(err), ops };
  }
}

/** The same workload on every structure (B-trees at three node sizes), counting only. */
export const COMPARE_CONFIGS = [
  { id: 'bst', t: 2, label: 'Binary search tree' },
  { id: 'avl', t: 2, label: 'AVL tree' },
  { id: 'btree', t: 2, label: 'B-tree, 3 keys/node' },
  { id: 'btree', t: 5, label: 'B-tree, 9 keys/node' },
  { id: 'btree', t: 16, label: 'B-tree, 31 keys/node' },
];

export function runTreeCompare(req: TreeCompareRequest): TreeCompareResult {
  try {
    const ops = resolveOps(req.source);
    const rows = COMPARE_CONFIGS.map(({ id, t, label }) => {
      const s = getTreeStructure(id);
      const c = new Float64Array(TREE_COUNTERS.names.length);
      let opVisits = 0, maxVisits = 0;
      const rec = new Recorder(s.specs(ops, { t }), false, Infinity, (kind) => {
        if (kind === TEV.opStart) { maxVisits = Math.max(maxVisits, opVisits); opVisits = 0; }
        const ci = TREE_COUNTERS.counterOf[kind];
        if (ci >= 0) c[ci]++;
        if (ci === C_VISITS) opVisits++;
      });
      s.run(rec, ops, { t });
      maxVisits = Math.max(maxVisits, opVisits);
      const height = id === 'btree' ? btreeWalk(rec.state, true).height : binaryHeight(rec.state);
      return {
        label, height, visits: c[C_VISITS], maxVisits, comparisons: id === 'btree' ? c[C_COMPARES] : c[C_VISITS],
        rotations: c[C_ROTATIONS], splits: c[C_SPLITS], mergesBorrows: c[C_MERGES] + c[C_BORROWS], wallMs: timeTree(s, ops, { t }),
      };
    });
    return { type: 'compare', id: req.id, ok: true, rows, ops: ops.length };
  } catch (err) {
    return { type: 'compare', id: req.id, ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function treeTransferList(r: TreeTraceResult): ArrayBuffer[] {
  if (!r.ok) return [];
  return [...new EventTape(r.tape).buffers(), r.checkpoints.state.buffer as ArrayBuffer, r.checkpoints.counters.buffer as ArrayBuffer, r.opStarts.buffer as ArrayBuffer, r.opResults.buffer as ArrayBuffer];
}
