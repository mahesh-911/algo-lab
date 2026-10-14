/** Problem inputs. Each DP algorithm declares which kind it takes. */
export type DPInput =
  | { kind: 'fib'; n: number }
  | { kind: 'strings'; a: string; b: string }
  | { kind: 'knapsack'; items: { w: number; v: number }[]; capacity: number }
  | { kind: 'coins'; coins: number[]; amount: number };

export type DPKind = DPInput['kind'];
export const DP_KINDS: DPKind[] = ['fib', 'strings', 'knapsack', 'coins'];

/** The table's shape and labels. 1-row tables are drawn wrapped. */
export interface TableShape {
  rows: number;
  cols: number;
  rowLabels?: string[];
  colLabels?: string[];
  rowTitle?: string;
  colTitle?: string;
}

export const MAX_DP_CELLS = 100_000;

// ---- State arrays ----
export const VALUE = 0, STATUS = 1, MARK = 2, VISITS = 3, ANSWER = 4;
/** STATUS values */
export const EMPTY = 0, FILLED = 1, ON_PATH = 2;
/** MARK values (what the current step is looking at) */
export const M_NONE = 0, M_CURRENT = 1, M_DEP = 2;

export const dpStateSpecs = (t: TableShape, answerCapacity: number) => {
  const cells = t.rows * t.cols;
  return [
    { name: 'value', size: cells, init: NaN },
    { name: 'status', size: cells, init: EMPTY },
    { name: 'mark', size: cells, init: M_NONE },
    { name: 'visits', size: cells, init: 0 },
    { name: 'answer', size: answerCapacity + 1, init: 0 }, // answer[0] = count
  ];
};

// ---- Events ----
export const DEV = {
  call: 0,    // a=row, b=col: start working on a cell (a recursive call, or the next cell in a loop)
  lookup: 1,  // a=row, b=col, v=value: read a filled cell as a dependency
  hit: 2,     // a=row, b=col, v=value: memoized result reused instead of recomputing
  fill: 3,    // a=row, b=col, c=choice, v=value: cell value computed
  focus: 4,   // a=row, b=col: return to a cell (after recursive calls)
  trace: 5,   // a=row, b=col: traceback walks through this cell
  answer: 6,  // a=encoded answer item, b=position
} as const;

export const C_CALLS = 0, C_LOOKUPS = 1, C_HITS = 2, C_FILLS = 3, C_TRACE = 4;

export const DP_COUNTERS = {
  names: ['Subproblems started', 'Table lookups', 'Memo hits', 'Values computed', 'Traceback steps'] as const,
  counterOf: Int8Array.from([C_CALLS, C_LOOKUPS, C_HITS, C_FILLS, -1 /* focus */, C_TRACE, -1 /* answer */]),
};
