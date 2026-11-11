import type { SearchCompareState } from '../../viz/search/useSearchTrace';

const fmt = (x: number) => x.toLocaleString();

export function SearchComparePanel({ state }: { state: SearchCompareState }) {
  if (state.status === 'error') return <p className="error">{state.error}</p>;
  if (state.status !== 'ready') return <p className="note">Running the same input through every algorithm…</p>;
  const { rows, input } = state;
  const minWork = Math.min(...rows.map((r) => r.work));
  if (input.kind === 'array') {
    const n = input.values.length;
    return (
      <div className="bench">
        <p className="note">The current array ({fmt(n)} values) and target {fmt(input.target)}. Binary search never needs more than ⌈log₂(n + 1)⌉ = {Math.ceil(Math.log2(n + 1))} comparisons.</p>
        <div className="table-wrap">
          <table className="compare">
            <thead><tr><th>Algorithm</th><th>Comparisons</th><th>Per element</th><th>ms</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.label}</td>
                  <td className={r.work === minWork ? 'best' : ''}>{fmt(r.counters[0])}</td>
                  <td>{(r.counters[0] / n).toFixed(3)}</td>
                  <td>{r.wallMs.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }
  const n = input.text.length;
  return (
    <div className="bench">
      <p className="note">
        The current text ({fmt(n)} characters) and pattern “{input.pattern}”. “Work” adds comparisons, preprocessing and hash updates.
        Try the worst-case inputs: each one hurts a different algorithm.
      </p>
      <div className="table-wrap">
        <table className="compare">
          <thead><tr><th>Algorithm</th><th>Comparisons</th><th>Per character</th><th>Alignments</th><th>Preprocessing</th><th>Hash updates</th><th>Spurious hits</th><th>Matches</th><th>Work</th><th>ms</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.label}</td>
                <td>{fmt(r.counters[0])}</td>
                <td>{(r.counters[0] / n).toFixed(2)}</td>
                <td>{fmt(r.counters[1])}</td>
                <td>{fmt(r.counters[2])}</td>
                <td>{fmt(r.counters[3])}</td>
                <td>{fmt(r.counters[4])}</td>
                <td>{fmt(r.counters[5])}</td>
                <td className={r.work === minWork ? 'best' : ''}>{fmt(r.work)}</td>
                <td>{r.wallMs.toFixed(3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
