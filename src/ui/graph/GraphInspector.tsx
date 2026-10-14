import { Fragment } from 'react';
import type { GraphAlgorithm } from '../../algorithms/graphTypes';
import { fmtNum } from '../../algorithms/graph/summaries';
import type { EventView } from '../../core/engine/EventTape';
import { describeGraphEvent } from '../../core/graph/describe';
import { COUNTERS, CURRENT, DIST, DONE, FRONTIER, NODE_STATE, PARENT, type Graph } from '../../core/graph/types';
import { GRAPH_COLORS } from '../../viz/graph/GraphRenderer';

interface Props {
  algo: GraphAlgorithm;
  graph: Graph | null;
  cursor: number;
  total: number;
  counters: Float64Array | null;
  state: readonly Float64Array[] | null;
  event: EventView | undefined;
  summary: string[] | null; // shown once the run reaches the end
  wallMs: number | null;
}

const fmt = (x: number) => x.toLocaleString();
const STATE_NAMES = ['—', 'frontier', 'current', 'done'];
const NEEDS: Record<string, string> = {
  any: 'Directed or undirected', directed: 'Directed only', undirected: 'Undirected only',
  ignored: 'Ignores weights', nonnegative: 'Weights ≥ 0', anyw: 'Any weights',
};

function Legend() {
  const item = (color: string, label: string, ring = false) => (
    <li><span className="swatch" style={ring ? { border: `2px solid ${color}` } : { background: color }} />{label}</li>
  );
  return (
    <ul className="legend">
      {item(GRAPH_COLORS.frontier, 'In the frontier')}
      {item(GRAPH_COLORS.current, 'Current node')}
      {item(GRAPH_COLORS.done, 'Done')}
      {item(GRAPH_COLORS.tree, 'Tree edge')}
      {item(GRAPH_COLORS.relax, 'Distance improved')}
    </ul>
  );
}

export function GraphInspector({ algo, graph, cursor, total, counters, state, event, summary, wallMs }: Props) {
  const n = graph?.labels.length ?? 0;
  const showTable = graph && state && n <= 30;
  return (
    <div className="inspector">
      <h3>{algo.name}</h3>
      <p className="note">{algo.purpose}</p>
      <dl>
        <dt>Step</dt><dd>{fmt(cursor)} / {fmt(total)}</dd>
        <dt>Now</dt><dd>{graph ? describeGraphEvent(event, graph) : '—'}</dd>
        {algo.counters.map((i) => (
          <Fragment key={i}><dt>{COUNTERS.names[i]}</dt><dd>{counters ? fmt(counters[i]) : '—'}</dd></Fragment>
        ))}
        <dt>Time</dt><dd>{wallMs === null ? '—' : `${wallMs.toFixed(3)} ms`}</dd>
      </dl>
      {summary && summary.length > 0 && (
        <>
          <h4>Result</h4>
          {summary.map((line) => <p key={line} className="result">{line}</p>)}
        </>
      )}
      <Legend />
      {showTable && (
        <table className="node-table">
          <thead><tr><th>Node</th><th>State</th><th>Dist</th><th>Parent</th></tr></thead>
          <tbody>
            {graph.labels.map((label, u) => {
              const s = state[NODE_STATE][u], d = state[DIST][u], p = state[PARENT][u];
              return (
                <tr key={u} className={s === CURRENT ? 'cur' : s === FRONTIER ? 'front' : s === DONE ? '' : 'muted'}>
                  <td>{label}</td><td>{STATE_NAMES[s]}</td>
                  <td>{Number.isFinite(d) ? fmtNum(d) : '∞'}</td><td>{p >= 0 ? graph.labels[p] : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <h4>Properties</h4>
      <dl>
        <dt>Time</dt><dd>{algo.complexity.time}</dd>
        <dt>Space</dt><dd>{algo.complexity.space}</dd>
        <dt>Graphs</dt><dd>{NEEDS[algo.needs.direction]}</dd>
        <dt>Weights</dt><dd>{NEEDS[algo.needs.weights === 'any' ? 'anyw' : algo.needs.weights]}</dd>
      </dl>
    </div>
  );
}
