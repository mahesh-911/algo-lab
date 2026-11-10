import { Fragment, useEffect, useRef } from 'react';
import type { DSUVariant } from '../../algorithms/dsuTypes';
import type { EventView } from '../../core/engine/EventTape';
import { describeDSUEvent } from '../../core/dsu/describe';
import { forestShape } from '../../core/dsu/inspect';
import { formatDSUOp } from '../../core/dsu/ops';
import { DM_OP, DMETA, DSU_COUNTERS, OP_CONNECTED, OP_UNION, type DSUOp } from '../../core/dsu/types';
import { TREE_COLORS } from '../../viz/tree/scene';

interface Props {
  variant: DSUVariant;
  ops: DSUOp[];
  n: number;
  opStarts: Int32Array | null;
  opResults: Int8Array | null;
  cursor: number;
  total: number;
  state: readonly Float64Array[] | null;
  counters: Float64Array | null;
  event: EventView | undefined;
  summary: string[] | null;
  wallMs: number | null;
  onSeek: (step: number) => void;
}

const fmt = (x: number) => x.toLocaleString();
const resultText = (op: DSUOp, r: number) =>
  op.type === OP_UNION ? (r === 1 ? ' ✓ merged' : ' (already one set)') : op.type === OP_CONNECTED ? (r === 1 ? ' → yes' : ' → no') : ' ✓';

export function DSUInspector({ variant, ops, n, opStarts, opResults, cursor, total, state, counters, event, summary, wallMs, onSeek }: Props) {
  const current = state ? state[DMETA][DM_OP] : -1;
  const shape = state ? forestShape(state) : null;
  const listRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = listRef.current?.querySelector('[aria-current="step"]');
    if (el) (el as HTMLElement).scrollIntoView({ block: 'nearest' });
  }, [current]);
  const legend = (color: string, label: string) => <li><span className="swatch" style={{ background: color }} />{label}</li>;
  return (
    <div className="inspector">
      <h3>{variant.name}</h3>
      <p className="note">{variant.purpose}</p>
      <dl>
        <dt>Step</dt><dd>{fmt(cursor)} / {fmt(total)}</dd>
        <dt>Now</dt><dd>{describeDSUEvent(event, ops)}</dd>
        <dt>Elements</dt><dd>{fmt(n)}</dd>
        <dt>Sets</dt><dd>{shape ? fmt(shape.sets) : '—'}</dd>
        <dt>Tallest tree</dt><dd>{shape ? shape.height : '—'}</dd>
        {[0, 1, 2, 3].map((i) => <Fragment key={i}><dt>{DSU_COUNTERS.names[i]}</dt><dd>{counters ? fmt(counters[i]) : '—'}</dd></Fragment>)}
        <dt>Time</dt><dd>{wallMs === null ? '—' : `${wallMs.toFixed(3)} ms`}</dd>
      </dl>
      {summary && summary.length > 0 && (<><h4>Result</h4>{summary.map((l) => <p key={l} className="result">{l}</p>)}</>)}
      <h4>Operations</h4>
      <ol className="op-list" ref={listRef}>
        {ops.map((op, i) => {
          const done = current > i || (current === i && cursor >= total);
          return (
            <li key={i} aria-current={i === current ? 'step' : undefined}>
              <button className="link" onClick={() => opStarts && opStarts[i] >= 0 && onSeek(opStarts[i])}>
                <span className="op-index">{i + 1}.</span> {formatDSUOp(op)}
                {done && <span className="op-result">{resultText(op, opResults?.[i] ?? -1)}</span>}
              </button>
            </li>
          );
        })}
      </ol>
      <ul className="legend">
        {legend(TREE_COLORS.current, 'Current')}
        {legend(TREE_COLORS.path, 'On the find path')}
        {legend(TREE_COLORS.new, 'Root found')}
        {legend(TREE_COLORS.changed, 'Pointer changed')}
      </ul>
      <p className="note">Arrows point from each element to its parent; a root has no arrow.{variant.byRank ? ' "r2" beside a root is its rank.' : ''}</p>
      <h4>Properties</h4>
      <dl>
        <dt>Find / union</dt><dd>{variant.findCost}</dd>
        <dt>Space</dt><dd>O(n)</dd>
      </dl>
    </div>
  );
}
