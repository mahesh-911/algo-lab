export interface BenchRequest {
  /** Generated inputs: every size × every generator. Ignored when `custom` is set. */
  ns: number[];
  generatorIds: string[];
  /** A user-supplied array to benchmark instead of generated inputs. */
  custom?: Float64Array;
  algorithmIds: string[];
  seed: number;
  repeats: number;
  /** Number of (input × algorithm) cells already finished; used to resume an interrupted run. */
  skip?: number;
}

export interface BenchRow {
  algorithm: string;
  generator: string;
  n: number;
  medianMs?: number;
  comparisons?: number;
  swaps?: number;
  writes?: number;
  auxPeak?: number;
  sorted?: boolean;
  skipped?: string;
}

export type BenchMessage =
  | { type: 'row'; row: BenchRow; done: number; total: number }
  | { type: 'done' }
  | { type: 'error'; message: string };
