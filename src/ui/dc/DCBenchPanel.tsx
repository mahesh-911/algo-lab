import type { DCKind } from '../../core/dc/types';
import type { BenchState } from '../../viz/dc/useDC';

const fmtMs = (ms: number) => (ms < 0.01 ? '<0.01' : ms < 10 ? ms.toFixed(2) : ms.toFixed(0));

export function DCBenchPanel({ kind, state, onRun }: { kind: DCKind; state: BenchState | undefined; onRun: () => void }) {
  const running = state?.status === 'running';
  const what = kind === 'numbers' ? 'long multiplication and Karatsuba from 16 to 2,048 digits'
    : kind === 'matrices' ? 'naive, blocked and Strassen multiplication from 16×16 to 512×512'
      : 'brute force and divide and conquer from 10 to 5,000 points';
  return (
    <div className="bench">
      <div className="row">
        <button className="primary" onClick={onRun} disabled={running}>{running ? 'Running…' : state?.status === 'ready' ? 'Run again' : 'Run benchmark'}</button>
        <span className="note">Times {what}, in your browser, without the step recording. Takes a few seconds.</span>
      </div>
      {state?.status === 'error' && <p className="error">{state.error}</p>}
      {state?.status === 'ready' && (() => {
        const r = state.result, labels = r.rows[0]?.cells.map((c) => c.label) ?? [];
        return (
          <>
            <ul className="crossovers">
              {r.crossovers.map((c) => (
                <li key={c.what}><strong>{c.size === null ? 'Not within these sizes' : r.sizeLabel === 'n' ? `From n = ${c.size.toLocaleString()}` : `From ${c.size.toLocaleString()} ${r.sizeLabel}`}</strong>: {c.what}.</li>
              ))}
            </ul>
            <div className="table-wrap">
              <table className="compare">
                <thead>
                  <tr><th rowSpan={2}>{r.sizeLabel}</th>{labels.map((l) => <th key={l} colSpan={2}>{l}</th>)}</tr>
                  <tr>{labels.map((l) => [<th key={`${l}ms`}>ms</th>, <th key={`${l}ops`}>{r.opsLabel}</th>])}</tr>
                </thead>
                <tbody>
                  {r.rows.map((row) => {
                    const fastest = Math.min(...row.cells.map((c) => c.ms)), fewest = Math.min(...row.cells.map((c) => c.ops));
                    return (
                      <tr key={row.size}>
                        <td>{row.size.toLocaleString()}</td>
                        {row.cells.map((c) => [
                          <td key={`${c.label}ms`} className={c.ms === fastest ? 'best' : ''}>{fmtMs(c.ms)}</td>,
                          <td key={`${c.label}ops`} className={c.ops === fewest ? 'best' : ''}>{c.ops.toLocaleString()}</td>,
                        ])}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="note">{r.note} A crossover counts only when the faster method keeps winning at every larger size (and, for times, by at least 10%).</p>
          </>
        );
      })()}
    </div>
  );
}
