export interface Edge { u: number; v: number; w: number }

/** Plain data, structured-clonable (goes to workers and IndexedDB as-is). */
export interface Graph {
  labels: string[];        // node names; node ids are indices
  edges: Edge[];           // edge ids are indices
  directed: boolean;
  weighted: boolean;       // false => every weight is 1 and weights aren't shown
  positions?: { x: number; y: number }[]; // normalized to [0, 1]; filled in by layout
}

export interface Incident { v: number; w: number; e: number }

/** adj[u] = edges leaving u (both directions for undirected), sorted by neighbor id for determinism. */
export function adjacency(g: Graph): Incident[][] {
  const adj: Incident[][] = g.labels.map(() => []);
  g.edges.forEach(({ u, v, w }, e) => {
    adj[u].push({ v, w, e });
    if (!g.directed && u !== v) adj[v].push({ v: u, w, e });
  });
  for (const list of adj) list.sort((x, y) => x.v - y.v || x.e - y.e);
  return adj;
}

// ---- State arrays (indices into Recorder.state) ----
export const NODE_STATE = 0, DIST = 1, PARENT = 2, EDGE_STATE = 3, ORDER = 4;

/** Node states. */
export const UNSEEN = 0, FRONTIER = 1, CURRENT = 2, DONE = 3;
/** Edge states. */
export const E_NONE = 0, E_SEEN = 1, E_TREE = 2, E_REJECTED = 3;

export const stateSpecs = (g: Graph) => [
  { name: 'nodeState', size: g.labels.length, init: UNSEEN },
  { name: 'dist', size: g.labels.length, init: Infinity },
  { name: 'parent', size: g.labels.length, init: -1 },
  { name: 'edgeState', size: g.edges.length, init: E_NONE },
  { name: 'order', size: g.labels.length + 1, init: -1 }, // order[0] = count, order[1..] = node ids
];

// ---- Event kinds ----
export const EV = {
  setDist: 0,   // a=node, v=dist
  discover: 1,  // a=node, b=from (-1), c=edge (-1): node enters the frontier
  visit: 2,     // a=node: node becomes current (taken from the frontier)
  examine: 3,   // a=edge, b=from, c=to
  relax: 4,     // a=edge, b=to, c=from, v=new dist
  stale: 5,     // a=node: outdated priority-queue entry skipped
  tree: 6,      // a=edge: edge joins the tree / MST
  reject: 7,    // a=edge: edge refused (would form a cycle)
  finish: 8,    // a=node: node fully explored
  output: 9,    // a=node, b=position: appended to the result order
  cycle: 10,    // a=remaining node count: a cycle prevents finishing
  backtrack: 11, // a=node: DFS returns to this node
} as const;

/** Counter indices. */
export const C_VISITED = 0, C_EXAMINED = 1, C_UPDATES = 2, C_PUSHES = 3, C_TREE = 4, C_REJECTED = 5;

export const COUNTERS = {
  names: ['Nodes visited', 'Edges examined', 'Distance updates', 'Frontier pushes', 'Edges added to tree', 'Edges rejected'] as const,
  counterOf: Int8Array.from([
    -1, // setDist
    3,  // discover
    0,  // visit
    1,  // examine
    2,  // relax
    -1, // stale
    4,  // tree
    5,  // reject
    -1, // finish
    -1, // output
    -1, // cycle
    -1, // backtrack
  ]),
};
