import { Fragment } from 'react';
import type { Entry } from '../../reference/complexity';
import { growthById, measurementsFor, type MeasureSpec } from '../../reference/measure';
import type { MeasureState } from '../../viz/reference/useMeasurements';
import { Cost } from './Cost';

interface Props {
  entry: Entry | null;
  measures: Record<string, MeasureState>;
  onMeasure: (id: string) => void;
  onOpenLab: (entry: Entry) => void;
}

const fmt = (x: number) => (Number.isInteger(x) ? x.toLocaleString() : x.toLocaleString(undefined, { maximumFractionDigits: 1 }));

function Measurement({ spec, state, onRun }: { spec: MeasureSpec; state: MeasureState | undefined; onRun: () => void }) {
  const running = state?.status === 'running';
  return (
    <div className="measure">
      <div className="measure-head">
        <strong>{spec.label}</strong>
        <button onClick={onRun} disabled={running}>{running ? 'Measuring…' : state?.status === 'done' ? 'Measure again' : 'Measure growth'}</button>
      </div>
      <p className="note">Input: {spec.input}. Counts {spec.counted}.</p>
      {state?.status === 'error' && <p className="error">{state.error}</p>}
      {state?.status === 'done' && (() => {
        const { points, fit } = state.result;
        const g = growthById(fit);
        return (
          <>
            <table className="measure-table">
              <thead><tr><th>n</th><th>Count</th><th>Change</th></tr></thead>
              <tbody>
                {points.map((p, i) => (
                  <tr key={p.n}>
                    <td>{fmt(p.n)}</td><td>{fmt(p.count)}</td>
                    <td>{i === 0 ? '' : `×${(p.count / points[i - 1].count).toFixed(2)}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="result">Best fit: <Cost value={g.label} />{fit === spec.expected ? '' : ` (expected ${growthById(spec.expected).label})`}</p>
          </>
        );
      })()}
      {spec.note && <p className="note">{spec.note}</p>}
    </div>
  );
}

export function EntryInspector({ entry, measures, onMeasure, onOpenLab }: Props) {
  if (!entry) {
    return (
      <div className="inspector">
        <h3>Complexity cheat sheet</h3>
        <p className="note">Click any row to see when to use it, the common interview trap, and (for anything the lab implements) a button that measures its growth for real.</p>
        <p className="note">Press <kbd>/</kbd> to search.</p>
      </div>
    );
  }
  const specs = measurementsFor(entry.id);
  return (
    <div className="inspector">
      <h3>{entry.name}</h3>
      <p className="note">{entry.group}</p>
      <dl>
        {entry.kind === 'algo' ? (
          <>
            <dt>Best</dt><dd><Cost value={entry.best} /></dd>
            <dt>Average</dt><dd><Cost value={entry.avg} /></dd>
            <dt>Worst</dt><dd><Cost value={entry.worst} /></dd>
          </>
        ) : entry.ops.map((o) => (
          <Fragment key={o.op}>
            <dt>{o.op}</dt>
            <dd><Cost value={o.cost} />{o.amortized && ' amortized'}{o.worst && <>, worst <Cost value={o.worst} /></>}</dd>
          </Fragment>
        ))}
        <dt>Space</dt><dd><Cost value={entry.space} /></dd>
        {entry.kind === 'algo' && entry.stable !== undefined && <><dt>Stable</dt><dd>{entry.stable ? 'Yes' : 'No'}</dd></>}
      </dl>
      <h4>When to use it</h4>
      <p className="prose">{entry.when}</p>
      <h4>Interview trap</h4>
      <p className="prose">{entry.gotcha}</p>
      {entry.lab && <p><button onClick={() => onOpenLab(entry)}>Open in the lab →</button></p>}
      {specs.length > 0 && (
        <>
          <h4>Measure it</h4>
          <p className="note">Runs the lab&rsquo;s counting mode at growing sizes and finds the growth rate that fits the counts best.</p>
          {specs.map((s) => <Measurement key={s.id} spec={s} state={measures[s.id]} onRun={() => onMeasure(s.id)} />)}
        </>
      )}
    </div>
  );
}
