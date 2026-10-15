import { Fragment, useEffect, useRef } from 'react';
import type { TreeStructure } from '../../algorithms/treeTypes';
import type { EventView } from '../../core/engine/EventTape';
import { describeTreeEvent } from '../../core/tree/describe';
import { binaryHeight, binaryInOrder, btreeWalk } from '../../core/tree/inspect';
import { M_OP, META, OP_NAMES, TREE_COUNTERS, type Op } from '../../core/tree/types';
import { TREE_COLORS } from '../../viz/tree/scene';

interface Props {
  algo: TreeStructure;
  t: number;
  ops: Op[];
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

function liveShape(algo: TreeStructure, st: readonly Float64Array[] | null): { keys: number; height: number } | null {
  if (!st) return null;
  try {
    if (algo.kind === 'btree') { const w = btreeWalk(st, false); return { keys: w.keys.length, height: w.height }; }
    return { keys: binaryInOrder(st).length, height: binaryHeight(st) };
  } catch { return null; }
}

export function TreeInspector({ algo, t, ops, opStarts, opResults, cursor, total, state, counters, event, summary, wallMs, onSeek }: Props) {
  const current = state ? state[META][M_OP] : -1;
  const shape = liveShape(algo, state);
  const listRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = listRef.current?.querySelector('[aria-current="step"]');
    if (el && 'scrollIntoView' in el) (el as HTMLElement).scrollIntoView({ block: 'nearest' });
  }, [current]);

  const legend = (color: string, label: string) => <li><span className="swatch" style={{ background: color }} />{label}</li>;
  return (
    <div className="inspector">
      <h3>{algo.name}{algo.kind === 'btree' ? ` (up to ${2 * t - 1} keys/node)` : ''}</h3>
      <p className="note">{algo.purpose}</p>
      <dl>
        <dt>Step</dt><dd>{fmt(cursor)} / {fmt(total)}</dd>
        <dt>Now</dt><dd>{describeTreeEvent(event, ops, state, algo.kind === 'binary')}</dd>
        <dt>Keys</dt><dd>{shape ? fmt(shape.keys) : '—'}</dd>
        <dt>Height</dt><dd>{shape ? `${shape.height}${algo.kind === 'btree' ? ' levels' : ''}` : '—'}</dd>
        {algo.counters.map((i) => <Fragment key={i}><dt>{TREE_COUNTERS.names[i]}</dt><dd>{counters ? fmt(counters[i]) : '—'}</dd></Fragment>)}
        <dt>Time</dt><dd>{wallMs === null ? '—' : `${wallMs.toFixed(3)} ms`}</dd>
      </dl>
      {summary && summary.length > 0 && (<><h4>Result</h4>{summary.map((l) => <p key={l} className="result">{l}</p>)}</>)}
      <h4>Operations</h4>
      <ol className="op-list" ref={listRef}>
        {ops.map((op, i) => {
          const res = opResults?.[i] ?? -1, done = current > i || (current === i && cursor >= total);
          return (
            <li key={i} aria-current={i === current ? 'step' : undefined}>
              <button className="link" onClick={() => opStarts && opStarts[i] >= 0 && onSeek(opStarts[i])}>
                <span className="op-index">{i + 1}.</span> {OP_NAMES[op.type]} {op.key}
                {done && <span className="op-result">{res === 1 ? ' ✓' : op.type === 0 ? ' (already there)' : ' (not found)'}</span>}
              </button>
            </li>
          );
        })}
      </ol>
      <ul className="legend">
        {legend(TREE_COLORS.current, 'Current')}
        {legend(TREE_COLORS.path, 'Visited')}
        {legend(TREE_COLORS.new, 'New / found')}
        {legend(TREE_COLORS.changed, 'Restructured')}
        {algo.kind === 'btree' && legend(TREE_COLORS.key, 'Key being compared')}
      </ul>
      <h4>Properties</h4>
      <dl>
        <dt>Search</dt><dd>{algo.complexity.search}</dd>
        <dt>Insert</dt><dd>{algo.complexity.insert}</dd>
        <dt>Delete</dt><dd>{algo.complexity.delete}</dd>
      </dl>
    </div>
  );
}
