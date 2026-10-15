import type { CompareRow } from '../../viz/tree/treeTraceJob';
import type { CompareState } from '../../viz/tree/useTreeTrace';

const fmt = (x: number) => x.toLocaleString();

export function ComparePanel({ state }: { state: CompareState }) {
  if (state.status === 'error') return <p className="error">{state.error}</p>;
  if (state.status !== 'ready') return <p className="note">Running the same operations on every structure…</p>;
  const rows = state.rows;
  const best = (pick: (r: CompareRow) => number) => Math.min(...rows.map(pick));
  const minH = best((r) => r.height), minV = best((r) => r.visits);
  return (
    <div className="bench">
      <p className="note">
        The current workload ({fmt(state.ops)} operations) on every structure. "Visits" counts nodes visited, the cost of each step down
        the tree; on disk each one is a read, which is why databases use wide B-tree nodes. "Merges" includes borrows from siblings.
      </p>
      <div className="table-wrap">
        <table className="compare">
          <thead><tr><th>Structure</th><th>Height</th><th title="Nodes visited">Visits</th><th>Per op</th><th>Worst op</th><th>Compares</th><th>Rotations</th><th>Splits</th><th title="Merges and borrows">Merges</th><th>ms</th></tr></thead>
          <tbody>
            {state.rows.map((r) => (
              <tr key={r.label}>
                <td>{r.label}</td>
                <td className={r.height === minH ? 'best' : ''}>{fmt(r.height)}</td>
                <td className={r.visits === minV ? 'best' : ''}>{fmt(r.visits)}</td>
                <td>{(r.visits / Math.max(1, state.ops)).toFixed(1)}</td>
                <td>{fmt(r.maxVisits)}</td>
                <td>{fmt(r.comparisons)}</td>
                <td>{fmt(r.rotations)}</td>
                <td>{fmt(r.splits)}</td>
                <td>{fmt(r.mergesBorrows)}</td>
                <td>{r.wallMs.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">Tip: pick "Sorted inserts" to watch the plain BST's height and visits explode while the others stay flat.</p>
    </div>
  );
}
