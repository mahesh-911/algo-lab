import { useEffect, useMemo, useRef } from 'react';
import type { Doc } from '../../searchEngine/corpus';
import { docText, indexAfter, type IndexStep } from '../../searchEngine/index';

const KIND_LABEL: Record<IndexStep['kind'], string> = {
  stop: 'stop word: skipped',
  'new-term': 'new term: new posting list',
  'new-posting': 'known term, first time on this page: new posting',
  repeat: 'known term on this page: count + 1',
};
export const describeIndexStep = (s: IndexStep | undefined, docs: readonly Doc[]) => !s ? 'Start: an empty index'
  : `“${docs[s.doc].title}” word ${s.pos + 1}: “${s.token.raw}”${s.token.term && s.token.term !== s.token.raw ? ` → term “${s.token.term}”` : ''}, ${KIND_LABEL[s.kind]}`;

export function IndexView({ docs, log, cursor }: { docs: readonly Doc[]; log: readonly IndexStep[]; cursor: number }) {
  const current = cursor > 0 ? log[cursor - 1] : undefined;
  const doc = current ? current.doc : 0;
  const postings = useMemo(() => indexAfter(log, cursor), [log, cursor]);
  const terms = useMemo(() => [...postings.keys()].sort(), [postings]);
  const text = docText(docs[doc]);
  const tokens = useMemo(() => log.filter((s) => s.doc === doc), [log, doc]);
  const rowRef = useRef<HTMLTableRowElement>(null);
  useEffect(() => { rowRef.current?.scrollIntoView({ block: 'nearest' }); }, [current?.token.term, cursor]);

  // the document text with each word coloured by what indexing did with it so far
  const pieces: JSX.Element[] = [];
  let at = 0;
  for (const s of tokens) {
    const { start, end } = s.token;
    if (start > at) pieces.push(<span key={`g${at}`}>{text.slice(at, start)}</span>);
    const done = current && (s.doc < current.doc || s.pos <= current.pos);
    const cls = s === current ? `tok cur k-${s.kind}` : !done ? 'tok' : s.kind === 'stop' ? 'tok stop' : 'tok done';
    pieces.push(<span key={start} className={cls}>{text.slice(start, end)}</span>);
    at = end;
  }
  if (at < text.length) pieces.push(<span key="end">{text.slice(at)}</span>);

  return (
    <div className="engine-split">
      <section className="engine-pane">
        <h4>Page {doc}: {docs[doc].title} <span className="muted">({doc + 1} of {docs.length})</span></h4>
        <p className="doc-text">{pieces}</p>
        <p className="note">Grey words are stop words (too common to help). Each other word is lowercased and stemmed into a <em>term</em>; stems don&rsquo;t have to be real words, they only have to match.</p>
      </section>
      <section className="engine-pane">
        <h4>Inverted index: {terms.length.toLocaleString()} terms</h4>
        <div className="index-table-wrap">
          <table className="index-table">
            <thead><tr><th>Term</th><th>Posting list: page (times)</th></tr></thead>
            <tbody>
              {terms.map((t) => {
                const cur = current?.token.term === t;
                return (
                  <tr key={t} ref={cur ? rowRef : undefined} className={cur ? 'cur' : ''}>
                    <td>{t}</td>
                    <td>{postings.get(t)!.map((p) => <span key={p.doc} className={`posting ${cur && p.doc === current!.doc ? 'cur' : ''}`} title={docs[p.doc].title}>{p.doc}{p.tf > 1 ? `×${p.tf}` : ''}</span>)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
