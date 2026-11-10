/** One union-find operation. `b` is unused for find. */
export const OP_UNION = 0, OP_FIND = 1, OP_CONNECTED = 2;
export interface DSUOp { type: 0 | 1 | 2; a: number; b: number }
export const DSU_OP_NAMES = ['union', 'find', 'connected'] as const;

export const MAX_DSU_ELEMENTS = 2000;
export const MAX_DSU_OPS = 6000;

// ---- State ----
/** parent[x] = −1 marks a root (each element starts as its own set). */
export const PARENT = 0, RANK = 1, DMARK = 2, DMETA = 3;
export const DM_OP = 0, DM_RESULT = 1;
/** Node marks */
export const D_NONE = 0, D_PATH = 1, D_CURRENT = 2, D_ROOT = 3, D_CHANGED = 4;

export const dsuSpecs = (n: number) => [
  { name: 'parent', size: n, init: -1 },
  { name: 'rank', size: n, init: 0 },
  { name: 'mark', size: n, init: D_NONE },
  { name: 'meta', size: 2, init: -1 },
];

// ---- Events ----
export const DEV = {
  opStart: 0,  // a=op index, b=op type, c=x, v=y
  hop: 1,      // a=node, b=its parent: follow one pointer up
  root: 2,     // a=root reached by a find
  compress: 3, // a=node, b=root: point node straight at the root
  link: 4,     // a=child root, b=new parent root
  rankUp: 5,   // a=root, v=new rank
  same: 6,     // a=root: union of two elements already in one set
  answer: 7,   // b=1 same set / 0 different (connected)
  opEnd: 8,    // a=op index, b=result
} as const;

export const C_HOPS = 0, C_REWRITES = 1, C_LINKS = 2, C_FINDS = 3;
export const DSU_COUNTERS = {
  names: ['Pointer hops', 'Pointers rewritten (compression)', 'Links (unions)', 'Find calls'] as const,
  counterOf: Int8Array.from([-1, C_HOPS, C_FINDS, C_REWRITES, C_LINKS, -1, -1, -1, -1]),
};
