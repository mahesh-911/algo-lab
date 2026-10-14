import { Fragment } from 'react';
import type { AnyDPAlgorithm } from '../../algorithms/dpTypes';
import type { EventView } from '../../core/engine/EventTape';
import { describeDPEvent } from '../../core/dp/describe';
import { DP_COUNTERS, type DPInput, type TableShape } from '../../core/dp/types';
import { DP_COLORS } from '../../viz/dp/DPRenderer';

interface Props {
  algo: AnyDPAlgorithm;
  input: DPInput | null;
  shape: TableShape | null;
  cursor: number;
  total: number;
  counters: Float64Array | null;
  event: EventView | undefined;
  summary: string[] | null;
  wallMs: number | null;
}

const fmt = (x: number) => x.toLocaleString();

export function DPInspector({ algo, input, shape, cursor, total, counters, event, summary, wallMs }: Props) {
  const swatch = (color: string, label: string, alpha = 0.5) => (
    <li><span className="swatch square" style={{ background: color, opacity: alpha + 0.3 }} />{label}</li>
  );
  return (
    <div className="inspector">
      <h3>{algo.name}</h3>
      <p className="note">{algo.purpose}</p>
      <dl>
        <dt>Step</dt><dd>{fmt(cursor)} / {fmt(total)}</dd>
        <dt>Now</dt><dd>{input && shape ? describeDPEvent(event, algo, input, shape.rows) : '—'}</dd>
        {algo.counters.map((i) => (
          <Fragment key={i}><dt>{DP_COUNTERS.names[i]}</dt><dd>{counters ? fmt(counters[i]) : '—'}</dd></Fragment>
        ))}
        <dt>Table</dt><dd>{shape ? `${fmt(shape.rows)} × ${fmt(shape.cols)}` : '—'}</dd>
        <dt>Time</dt><dd>{wallMs === null ? '—' : `${wallMs.toFixed(3)} ms`}</dd>
      </dl>
      {summary && summary.length > 0 && (
        <>
          <h4>Result</h4>
          {summary.map((line) => <p key={line} className="result">{line}</p>)}
        </>
      )}
      <h4>Recurrence</h4>
      <div className="recurrence">{algo.recurrence.map((line) => <div key={line}>{line}</div>)}</div>
      <ul className="legend">
        {swatch(DP_COLORS.current, 'Current cell', 0.3)}
        {swatch(DP_COLORS.dep, 'Looked up')}
        {swatch(DP_COLORS.filled, 'Computed', 0.15)}
        {swatch(DP_COLORS.path, 'Answer path')}
      </ul>
      <h4>Properties</h4>
      <dl>
        <dt>Time</dt><dd>{algo.complexity.time}</dd>
        <dt>Space</dt><dd>{algo.complexity.space}</dd>
      </dl>
    </div>
  );
}
