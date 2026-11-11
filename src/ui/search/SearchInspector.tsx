import { Fragment } from 'react';
import type { SearchAlgorithm } from '../../algorithms/searchTypes';
import { horspoolTable } from '../../algorithms/search/text';
import type { EventView } from '../../core/engine/EventTape';
import { describeSearchEvent } from '../../core/search/describe';
import { AM_ANSWER, AM_DONE, AMETA, C_CMP, C_HASH, C_MATCHES, C_PRE, C_SPURIOUS, C_WINDOWS, RK_BASE, RK_MOD, SEARCH_COUNTERS, SEV, TM_DONE, TMETA, type SearchInput } from '../../core/search/types';
import { SEARCH_COLORS } from '../../viz/search/SearchRenderers';

interface Props {
  algo: SearchAlgorithm;
  input: SearchInput | null;
  cursor: number;
  total: number;
  state: readonly Float64Array[] | null;
  counters: Float64Array | null;
  event: EventView | undefined;
  matches: number[] | null;
  summary: string[] | null;
  wallMs: number | null;
}

const fmt = (x: number) => x.toLocaleString();
const show = (c: string) => (c === ' ' ? '␣' : c === '\n' ? '↵' : c);

export function SearchInspector({ algo, input, cursor, total, state, counters, event, matches, summary, wallMs }: Props) {
  const legend = (color: string, label: string) => <li><span className="swatch square" style={{ background: color }} />{label}</li>;
  const shown = algo.kind === 'array' ? [C_CMP]
    : algo.id === 'rabin-karp' ? [C_CMP, C_WINDOWS, C_HASH, C_SPURIOUS, C_MATCHES]
    : algo.id === 'naive' ? [C_CMP, C_WINDOWS, C_MATCHES] : [C_CMP, C_WINDOWS, C_PRE, C_MATCHES];
  const done = state ? (input?.kind === 'array' ? state[AMETA][AM_DONE] === 1 : state[TMETA][TM_DONE] === 1) : false;
  const decidingChar = event?.kind === SEV.align && event.v >= 0 ? String.fromCharCode(event.v) : null;
  return (
    <div className="inspector">
      <h3>{algo.name}</h3>
      <p className="note">{algo.purpose}</p>
      <dl>
        <dt>Cost</dt><dd>{algo.cost}</dd>
        {algo.kind === 'text' && <><dt>Preprocessing</dt><dd>{algo.preprocessing}</dd></>}
        <dt>Step</dt><dd>{fmt(cursor)} / {fmt(total)}</dd>
        <dt>Now</dt><dd>{input ? describeSearchEvent(event, algo, input) : '—'}</dd>
        {shown.map((i) => <Fragment key={i}><dt>{SEARCH_COUNTERS.names[i]}</dt><dd>{counters ? fmt(counters[i]) : '—'}</dd></Fragment>)}
        {algo.kind === 'array' && input?.kind === 'array' && done && state && (
          <><dt>Answer</dt><dd>{state[AMETA][AM_ANSWER] < 0 ? 'not found' : `index ${state[AMETA][AM_ANSWER]}`}</dd></>
        )}
        <dt>Time</dt><dd>{wallMs === null ? '—' : `${wallMs.toFixed(3)} ms`}</dd>
      </dl>
      {algo.kind === 'array' && <p className="note">Returns {algo.answers}.</p>}

      {algo.id === 'horspool' && input?.kind === 'text' && (
        <>
          <h4>Shift table</h4>
          <table className="node-table">
            <thead><tr><th>Window ends in</th><th>Slide by</th></tr></thead>
            <tbody>
              {[...horspoolTable(input.pattern)].map(([c, s]) => (
                <tr key={c} className={decidingChar === c ? 'cur' : ''}><td><code>{show(c)}</code></td><td>{s}</td></tr>
              ))}
              <tr className={decidingChar !== null && !horspoolTable(input.pattern).has(decidingChar) ? 'cur' : ''}><td>anything else</td><td>{input.pattern.length}</td></tr>
            </tbody>
          </table>
        </>
      )}
      {algo.id === 'rabin-karp' && <p className="note">Hash = the window read as a base-{RK_BASE} number, mod {RK_MOD}. Rolling it drops the left character and adds the right one in O(1).</p>}

      {algo.kind === 'text' && matches && done && (
        <>
          <h4>Matches</h4>
          <p className="result">{matches.length === 0 ? 'None.' : `${matches.slice(0, 30).join(', ')}${matches.length > 30 ? `, … (${fmt(matches.length)} in all)` : ''}`}</p>
        </>
      )}
      {summary && done && summary.map((s) => <p key={s} className="result">{s}</p>)}

      <ul className="legend">
        {algo.kind === 'text' ? (
          <>
            {legend(SEARCH_COLORS.match, 'match')}
            {legend(SEARCH_COLORS.mismatch, 'mismatch')}
            {algo.id === 'kmp' && legend(SEARCH_COLORS.known, 'known to match (not compared again)')}
            {legend(SEARCH_COLORS.found, 'inside a found match')}
          </>
        ) : (
          <>
            {legend(SEARCH_COLORS.range, 'still a candidate')}
            {legend(SEARCH_COLORS.probe, 'compared now')}
            {legend('#e3a21a', 'compared earlier')}
            {legend(SEARCH_COLORS.answer, 'answer')}
          </>
        )}
      </ul>
    </div>
  );
}
