import type { AnyDCAlgorithm } from '../../algorithms/dcTypes';
import type { EventView } from '../../core/engine/EventTape';
import { describeDCEvent } from '../../core/dc/describe';
import { totals } from '../../core/dc/DCRunner';
import { M_BEST_D, M_CURRENT, META, type CallInfo, type DCInput } from '../../core/dc/types';
import { schoolbookMultiplications } from '../../algorithms/dc/karatsuba';

interface Props {
  algo: AnyDCAlgorithm;
  input: DCInput | null;
  calls: readonly CallInfo[];
  cursor: number; total: number;
  state: readonly Float64Array[] | null;
  event: EventView | undefined;
  result: string | null;
  wallMs: number | null;
}

const int = (x: number) => x.toLocaleString();

export function DCInspector({ algo, input, calls, cursor, total, state, event, result, wallMs }: Props) {
  const t = state ? totals(state) : null;
  const cur = state ? state[META][M_CURRENT] : -1;
  const call = cur >= 0 ? calls[cur] : null;
  const started = state ? calls.filter((_, i) => state[0][i] !== 0).length : 0;
  const done = total > 0 && cursor >= total;
  const naive = !input ? null
    : input.kind === 'numbers' ? `${int(schoolbookMultiplications(input.x, input.y))} digit products`
      : input.kind === 'matrices' ? `${int(input.n ** 3)} multiplications`
        : `${int((input.xs.length * (input.xs.length - 1)) / 2)} distances`;
  return (
    <div className="inspector">
      <h3>{algo.name}</h3>
      <p className="note">{algo.purpose}</p>
      <div className="recurrence">{algo.recurrence.map((r) => <div key={r}>{r}</div>)}</div>
      <dl>
        <dt>Step</dt><dd>{int(cursor)} / {int(total)}</dd>
        <dt>Now</dt><dd>{input ? describeDCEvent(event, input.kind, calls) : '—'}</dd>
        <dt>Calls</dt><dd>{int(started)} / {int(calls.length)}</dd>
        {algo.kind !== 'points' && <><dt>Multiplications</dt><dd>{t ? int(t.muls) : '—'}</dd></>}
        {algo.kind !== 'points' && <><dt>Additions</dt><dd>{t ? int(t.adds) : '—'}</dd></>}
        {algo.kind === 'points' && <><dt>Distances</dt><dd>{t ? int(t.dists) : '—'}</dd></>}
        {algo.kind === 'points' && state && state[META][M_BEST_D] >= 0 && <><dt>Closest so far</dt><dd>{state[META][M_BEST_D].toFixed(2)}</dd></>}
        <dt>Without D&amp;C</dt><dd>{naive ?? '—'}</dd>
        <dt>Time</dt><dd>{wallMs === null ? '—' : `${wallMs.toFixed(1)} ms (recorded run)`}</dd>
      </dl>
      {call && (
        <div className="call-card">
          <div className="call-role">{call.role}</div>
          <div className="call-label">{call.label}{state && state[0][cur] === 2 ? ` = ${call.result}` : ''}</div>
          <div className="note">depth {call.depth}{call.parent >= 0 ? `, called by #${call.parent}` : ''}</div>
          {state && state[0][cur] === 2 && call.detail?.map((d) => <div key={d} className="note">{d}</div>)}
        </div>
      )}
      {done && result && input?.kind === 'numbers' && <p className="result">Product: <code className="wrap">{result}</code></p>}
      {done && input?.kind === 'points' && result && <p className="result">Closest pair: points {result.split(',')[0]} and {result.split(',')[1]}, distance {Number(result.split(',')[2]).toFixed(3)}.</p>}
      {done && t && naive && <p className="result">{algo.kind === 'points'
        ? `${int(t.dists)} distances instead of ${naive}.`
        : `${int(t.muls)} multiplications instead of ${naive}${algo.kind === 'matrices' ? `, but ${int(t.adds)} additions on top` : ''}.`}</p>}
    </div>
  );
}
