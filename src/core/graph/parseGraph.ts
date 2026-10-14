import { MAX_GRAPH_EDGES, MAX_GRAPH_NODES } from './generators';
import type { Edge, Graph } from './types';

export type GraphParseResult =
  | { ok: true; graph: Graph; stats: { nodes: number; edges: number; selfLoops: number } }
  | { ok: false; error: string };

const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;
const ARROWS = new Set(['->', '-', '--', '—', '=>', '<->']);

/**
 * One edge per line: `A B` or `A B 4` (weight). Separators: spaces, tabs or commas.
 * `A -> B 4` and `A - B` also work. A line with a single name adds an isolated node.
 * Lines starting with # are comments. Node names are any text without spaces or commas.
 */
export function parseGraph(text: string, directed: boolean): GraphParseResult {
  const labels: string[] = [];
  const ids = new Map<string, number>();
  const id = (name: string) => {
    let i = ids.get(name);
    if (i === undefined) { i = labels.length; ids.set(name, i); labels.push(name); }
    return i;
  };
  const edges: Edge[] = [];
  let weighted = false, selfLoops = 0;
  const lines = text.split(/\r?\n/);

  for (let ln = 0; ln < lines.length; ln++) {
    const line = lines[ln].replace(/#.*$/, '').trim();
    if (!line) continue;
    const tokens = line.split(/[\s,]+/).filter((t) => t && !ARROWS.has(t));
    const where = `line ${ln + 1}`;
    if (tokens.length === 1) { id(tokens[0]); continue; }
    if (tokens.length > 3) return { ok: false, error: `${where} has ${tokens.length} items; expected "from to" or "from to weight".` };
    let w = 1;
    if (tokens.length === 3) {
      if (!NUMBER.test(tokens[2]) || !Number.isFinite(Number(tokens[2]))) {
        return { ok: false, error: `${where}: weight "${tokens[2]}" is not a number.` };
      }
      w = Number(tokens[2]);
      weighted = true;
    }
    const u = id(tokens[0]), v = id(tokens[1]);
    if (u === v) selfLoops++;
    edges.push({ u, v, w });
    if (labels.length > MAX_GRAPH_NODES) return { ok: false, error: `Too many nodes: the limit is ${MAX_GRAPH_NODES.toLocaleString()}.` };
    if (edges.length > MAX_GRAPH_EDGES) return { ok: false, error: `Too many edges: the limit is ${MAX_GRAPH_EDGES.toLocaleString()}.` };
  }
  if (labels.length === 0) return { ok: false, error: 'No edges found. Write one edge per line, like "A B 4".' };
  return { ok: true, graph: { labels, edges, directed, weighted }, stats: { nodes: labels.length, edges: edges.length, selfLoops } };
}
