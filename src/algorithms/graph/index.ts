import type { GraphAlgorithm } from '../graphTypes';
import { bfs } from './bfs';
import { dfs } from './dfs';
import { dijkstra } from './dijkstra';
import { kruskal } from './kruskal';
import { prim } from './prim';
import { topoSort } from './topo';

export const GRAPH_ALGORITHMS: GraphAlgorithm[] = [bfs, dfs, dijkstra, topoSort, prim, kruskal];
