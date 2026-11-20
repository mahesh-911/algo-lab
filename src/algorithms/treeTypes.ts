import type { Recorder, StateArraySpec } from '../core/engine/EventTape';
import type { Op } from '../core/tree/types';
import type { Pseudocode } from '../pseudocode/pseudo';

export interface TreeParams { t: number } // B-tree minimum degree (ignored by binary trees)

export interface TreeStructure {
  id: string;
  name: string;
  purpose: string;
  kind: 'binary' | 'btree';
  /** Which counters mean something here (indices into TREE_COUNTERS.names). */
  counters: number[];
  complexity: { search: string; insert: string; delete: string; space: string };
  /** Shown beside the visualization; `run` marks which line each step comes from. */
  pseudocode: Pseudocode;
  specs(ops: readonly Op[], p: TreeParams): StateArraySpec[];
  /** Runs every operation in order. Pure: all state changes go through the context it creates on `rec`. */
  run(rec: Recorder, ops: readonly Op[], p: TreeParams): void;
  summarize(ops: readonly Op[], state: readonly Float64Array[], p: TreeParams): string[];
}
