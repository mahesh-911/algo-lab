import { useMemo, useState } from 'react';
import { getDPAlgorithm, prepare, traceDP } from '../../core/dp/DPRunner';
import { describeEdits } from '../../algorithms/dp/editDistance';
import { ANSWER } from '../../core/dp/types';
import { stem } from '../../searchEngine/text';
import { allowedTypos, correct } from '../../searchEngine/typo';
import { DPView } from '../../viz/dp/DPView';
import { int, QueryBox } from './common';

export function TypoView({ vocab, word, setWord }: { vocab: ReadonlyMap<string, number>; word: string; setWord: (w: string) => void }) {
  const raw = word.toLowerCase().replace(/[^a-z0-9]/g, '');
  const term = stem(raw);
  const c = useMemo(() => correct(term, vocab), [term, vocab]);
  const [picked, setPicked] = useState<string | null>(null);
  // if the word is already indexed, show its nearest *other* term
  const fallback = c.candidates.find((x) => x.term !== term)?.term ?? null;
  const target = picked && c.candidates.some((x) => x.term === picked) ? picked : vocab.has(term) ? fallback : c.best?.term ?? null;
  const dp = useMemo(() => {
    if (!target || !term) return null;
    const algo = getDPAlgorithm('edit'), input = { kind: 'strings' as const, a: term, b: target };
    const { shape } = prepare(algo, input);
    const { state } = traceDP(algo, input);
    const ops = Array.from(state[ANSWER].subarray(1, 1 + state[ANSWER][0]));
    return { shape, state, edits: describeEdits(input, ops, 6) };
  }, [term, target]);
  return (
    <div className="engine-typo">
      <div className="row">
        <QueryBox value={word} onChange={(v) => { setWord(v.slice(0, 40)); setPicked(null); }} label="A word to correct" placeholder="Misspell something, e.g. serch" />
        {raw && term !== raw && <span className="note">stemmed to “{term}”, the form the index uses</span>}
      </div>
      {!term ? <p className="note">Type a word.</p> : (
        <div className="engine-split">
          <section className="engine-pane">
            <h4>{vocab.has(term) ? `\u201c${term}\u201d is in the index, so no correction is needed. Nearby terms:` : `Terms within ${c.allowed} edit${c.allowed === 1 ? '' : 's'} of \u201c${term}\u201d`}</h4>
            {c.allowed === 0 && <p className="note">Words of 1–2 letters aren’t corrected: almost anything is within one edit of them.</p>}
            {c.candidates.length === 0 && c.allowed > 0 && <p className="note">Nothing close enough. The engine ignores this word.</p>}
            <table className="compare">
              <thead><tr><th>Term</th><th>Edits</th><th>Pages</th></tr></thead>
              <tbody>
                {c.candidates.slice(0, 12).map((x) => (
                  <tr key={x.term} className={x.term === target ? 'sel' : ''} onClick={() => setPicked(x.term)} style={{ cursor: 'pointer' }}>
                    <td>{x.term}{x === c.best && !vocab.has(term) ? ' \u2190 chosen' : ''}</td><td>{x.distance}</td><td>{x.df}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="note">
              Checked {int(c.computed)} of {int(c.computed + c.skipped)} terms; skipped {int(c.skipped)} whose length differs by more than {c.allowed}, since each extra letter costs at least one edit.
              Ties go to the term on more pages.
            </p>
          </section>
          <section className="engine-pane">
            <h4>{target ? `Edit distance table: ${term} \u2192 ${target}` : 'Edit distance table'}</h4>
            {dp && (
              <>
                <div className="typo-dp"><DPView frame={{ shape: dp.shape, state: dp.state, event: undefined, showVisits: false }} /></div>
                <p className="note">The same table the dynamic programming lab builds. The highlighted path is one cheapest way: {dp.edits.join('; ') || 'no edits'}.</p>
              </>
            )}
          </section>
        </div>
      )}
      <p className="note">Allowed typos: none for 1–2 letters, one for 3–4, two for longer words ({`\u201c${term}\u201d gets ${allowedTypos(term)}`}).</p>
    </div>
  );
}
