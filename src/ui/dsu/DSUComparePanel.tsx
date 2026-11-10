import type { DSUCompareRow } from '../../viz/dsu/dsuTraceJob';
import type { DSUCompareState } from '../../viz/dsu/useDSUTrace';

const fmt = (x: number) => x.toLocaleString();

export function DSUComparePanel({ state }: { state: DSUCompareState }) {
  if (state.status === 'error') return <p className="error">{state.error}</p>;
  if (state.status !== 'ready') return <p className="note">Running the same operations on every variant…</p>;
  const rows: DSUCompareRow[] = state.rows;
  const minH = Math.min(...rows.map((r) => r.height)), minHops = Math.min(...rows.map((r) => r.hops));
  return (
    <div className="bench">
      <p className="note">
        The current workload ({fmt(state.ops)} operations) on every variant. "Hops" counts pointers followed during finds: the real cost.
        Try "Chain, then repeated finds" to see the naive version pay for every find.
      </p>
      <div className="table-wrap">
        <table className="compare">
          <thead><tr><th>Variant</th><th>Tallest tree</th><th>Hops</th><th>Per op</th><th>Worst op</th><th>Rewrites</th><th>Links</th><th>ms</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.label}</td>
                <td className={r.height === minH ? 'best' : ''}>{fmt(r.height)}</td>
                <td className={r.hops === minHops ? 'best' : ''}>{fmt(r.hops)}</td>
                <td>{(r.hops / Math.max(1, state.ops)).toFixed(2)}</td>
                <td>{fmt(r.worstOp)}</td>
                <td>{fmt(r.rewrites)}</td>
                <td>{fmt(r.links)}</td>
                <td>{r.wallMs.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
