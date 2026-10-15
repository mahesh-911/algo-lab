/** One operation in a workload. */
export const OP_INSERT = 0, OP_DELETE = 1, OP_SEARCH = 2;
export interface Op { type: 0 | 1 | 2; key: number }
export const OP_NAMES = ['insert', 'delete', 'search'] as const;

export const MAX_TREE_OPS = 3000;

// ---- Shared state indices ----
// Binary trees (BST, AVL): node pool, one slot per insert.
export const KEY = 0, LEFT = 1, RIGHT = 2, HEIGHT = 3, NMARK = 4, META = 5;
// B-tree: node pool; keys/children stored flat (node * maxKeys + i).
export const BKEY = 0, BCOUNT = 1, BCHILD = 2, BLEAF = 3; // NMARK = 4, META = 5 shared
export const KMARK = 6;
/** META slots */
export const M_ROOT = 0, M_OP = 1, M_RESULT = 2, M_T = 3;

/** Node marks */
export const N_NONE = 0, N_PATH = 1, N_CURRENT = 2, N_NEW = 3, N_CHANGED = 4, N_FOUND = 5;

// ---- Events ----
export const TEV = {
  opStart: 0,     // a=op index, b=op type, v=key
  step: 1,        // binary: a=node, b=cmp+1 (0 less, 1 equal, 2 greater), v=key being looked for
  succ: 2,        // binary: a=node, walking to the in-order successor
  visit: 3,       // B-tree: a=node (a "disk read")
  bcompare: 4,    // B-tree: a=node, b=slot, c=cmp+1, v=key
  create: 5,      // binary: a=node, v=key
  remove: 6,      // binary: a=node, v=key
  setKey: 7,      // a=node, b=slot, v=new key
  rotate: 8,      // a=node, b=0 left / 1 right, c=new subtree root
  height: 9,      // a=node, v=new height
  split: 10,      // B-tree: a=parent, b=child index, c=new node
  merge: 11,      // B-tree: a=parent, b=child index (merged with b+1)
  borrow: 12,     // B-tree: a=parent, b=child index, c=0 from left / 1 from right
  newRoot: 13,    // B-tree: a=new root
  shrinkRoot: 14, // B-tree: a=new root
  insertKey: 15,  // B-tree: a=node, b=slot, v=key
  removeKey: 16,  // B-tree: a=node, b=slot, v=key
  found: 17,      // a=node, b=slot
  notFound: 18,
  duplicate: 19,  // a=node
  opEnd: 20,      // a=op index, b=1 success / 0 no-op
} as const;

export const C_VISITS = 0, C_COMPARES = 1, C_ROTATIONS = 2, C_SPLITS = 3, C_MERGES = 4, C_BORROWS = 5, C_CREATED = 6;

export const TREE_COUNTERS = {
  names: ['Nodes visited', 'Key comparisons', 'Rotations', 'Node splits', 'Node merges', 'Borrows from siblings', 'Nodes created'] as const,
  counterOf: Int8Array.from([
    -1,          // opStart
    C_VISITS,    // step
    C_VISITS,    // succ
    C_VISITS,    // visit
    C_COMPARES,  // bcompare
    C_CREATED,   // create
    -1,          // remove
    -1,          // setKey
    C_ROTATIONS, // rotate
    -1,          // height
    C_SPLITS,    // split
    C_MERGES,    // merge
    C_BORROWS,   // borrow
    -1, -1, -1, -1, -1, -1, -1, -1, // newRoot … opEnd
  ]),
};

const meta = { name: 'meta', size: 4, init: -1 };

export function binarySpecs(ops: readonly Op[]) {
  const cap = Math.max(1, ops.filter((o) => o.type === OP_INSERT).length);
  return [
    { name: 'key', size: cap, init: NaN },
    { name: 'left', size: cap, init: -1 },
    { name: 'right', size: cap, init: -1 },
    { name: 'height', size: cap, init: 0 },
    { name: 'mark', size: cap, init: N_NONE },
    meta,
  ];
}

/**
 * Node capacity for a B-tree: every node ever created comes from a split (≤ inserts + merges)
 * or a root change, and merges ≤ deletes, so 2·ops + 2 is always enough. Freed nodes aren't
 * reused, so a node keeps its identity for animation.
 */
export function btreeSpecs(ops: readonly Op[], t: number) {
  const cap = 2 * ops.length + 2, maxKeys = 2 * t - 1;
  return [
    { name: 'keys', size: cap * maxKeys, init: NaN },
    { name: 'count', size: cap, init: 0 },
    { name: 'children', size: cap * 2 * t, init: -1 },
    { name: 'leaf', size: cap, init: 1 },
    { name: 'mark', size: cap, init: N_NONE },
    meta,
    { name: 'keyMark', size: cap * maxKeys, init: 0 },
  ];
}
