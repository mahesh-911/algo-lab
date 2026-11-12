import type { Doc } from '../../searchEngine/corpus';
import type { MergeStep } from '../../searchEngine/intersect';
import { shown, type Engine, type SearchResult } from '../../searchEngine/search';
import { DocChip, QueryBox } from './common';

export function describeMerge(s: MergeStep | undefined): string {
  if (!s) return 'Start: both pointers at the beginning of the two shortest lists';
  if (s.action === 'match') return `Page ${s.a} is in both lists: keep it, move both pointers`;
  return s.action === 'advance-a'
    ? `Page ${s.a} < page ${s.b}: ${s.a} can’t be in the other list any more, move the left pointer`
    : `Page ${s.b} < page ${s.a}: ${s.b} can’t be in the other list any more, move the right pointer`;
}

export function IntersectView({ engine, docs, result, cursor, query, setQuery }: { engine: Engine; docs: readonly Doc[]; result: SearchResult; cursor: number; query: string; setQuery: (q: string) => void }) {
  const { intersection: X, terms, lists } = result;
  const step = cursor > 0 ? X.steps[cursor - 1] : undefined;
  const round = step ? step.round : 0;
  const done = cursor >= X.steps.length;
  const r = X.rounds[round];
  // output so far in this round
  const outSoFar = r ? X.steps.slice(0, cursor).filter((s) => s.round === round && s.action === 'match').map((s) => s.a) : [];
  const row = (ids: readonly number[], pointer: number, side: 'a' | 'b') => (
    <div className="chip-row">
      {ids.map((d, i) => <DocChip key={d} id={d} title={docs[d].title} tone={i === pointer ? side : i < pointer ? 'dim' : undefined} />)}
    </div>
  );
  // the pair compared in the current step
  const [pi, pj] = step ? [step.i, step.j] : [0, 0];
  return (
    <div className="engine-intersect">
      <div className="row"><QueryBox value={query} onChange={setQuery} label="Query" placeholder="Words to find together, e.g. sorted array" /></div>
      {terms.length === 0 ? <p className="note">Type a query with at least one indexed word.</p> : (
        <>
          <h4>Posting lists, shortest first <span className="muted">(page numbers; hover for titles)</span></h4>
          {X.order.map((li, k) => (
            <div key={li} className="list-line">
              <span className="list-term">{k + 1}. {shown(engine, terms[li])} <span className="muted">({lists[li].length})</span></span>
              <div className="chip-row">{lists[li].map((d) => <DocChip key={d} id={d} title={docs[d].title} />)}</div>
            </div>
          ))}
          {terms.length === 1 && <p className="note">One word: its posting list is the answer, nothing to intersect.</p>}
          {r && (
            <>
              <h4>Round {round + 1} of {X.rounds.length}: {round === 0 ? 'the two shortest lists' : 'the result so far with the next list'}</h4>
              <div className="list-line"><span className="list-term">left</span>{row(r.left, pi, 'a')}</div>
              <div className="list-line"><span className="list-term">right</span>{row(r.right, pj, 'b')}</div>
              <div className="list-line"><span className="list-term">in both</span>
                <div className="chip-row">{(done ? r.out : outSoFar).map((d) => <DocChip key={d} id={d} title={docs[d].title} tone="match" />)}</div>
              </div>
            </>
          )}
          {done && (
            <p className="result">
              {X.result.length ? `Pages with every word: ${X.result.map((d) => docs[d].title).join(', ')}.` : 'No page has every word.'}{' '}
              {X.comparisons} comparison{X.comparisons === 1 ? '' : 's'}; the lists hold {lists.reduce((s, l) => s + l.length, 0)} entries in all.
              {X.rounds.length < terms.length - 1 && ' Stopped early: once the result is empty, nothing can match.'}
            </p>
          )}
        </>
      )}
    </div>
  );
}
