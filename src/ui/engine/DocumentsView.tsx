import { useRef, useState } from 'react';
import { DEFAULT_CORPUS_SOURCE, MAX_CORPUS_CHARS, MAX_DOCS, parseCorpus, type Corpus } from '../../searchEngine/corpus';

export function DocumentsView({ corpus, source, isDefault, onApply }: { corpus: Corpus; source: string; isDefault: boolean; onApply: (src: string | null) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [error, setError] = useState<string | null>(null);
  const apply = () => {
    const text = ref.current?.value ?? '';
    const r = parseCorpus(text);
    if (!r.ok) { setError(r.error); return; }
    setError(null);
    onApply(text === DEFAULT_CORPUS_SOURCE ? null : text);
  };
  const reset = () => { if (ref.current) ref.current.value = DEFAULT_CORPUS_SOURCE; setError(null); onApply(null); };
  const inbound = corpus.docs.map((d) => corpus.docs.filter((x) => x.links.includes(d.id)).length);
  return (
    <div className="engine-docs">
      <p className="note">
        Every page starts with <code>## Title</code>, then an optional <code>links: Title, Title</code> line, then its text.
        Up to {MAX_DOCS} pages and {MAX_CORPUS_CHARS.toLocaleString()} characters. Everything (index, ranks, trie) is rebuilt when you apply.
      </p>
      <textarea ref={ref} className="corpus-editor" spellCheck={false} defaultValue={source} key={source === DEFAULT_CORPUS_SOURCE ? 'default' : 'custom'} aria-label="The pages, in text form" />
      <div className="row">
        <button className="primary" onClick={apply}>Apply changes</button>
        {!isDefault && <button onClick={reset}>Restore the built-in pages</button>}
        {error && <span className="error">{error}</span>}
      </div>
      {corpus.warnings.length > 0 && <ul className="warnings">{corpus.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
      <table className="compare">
        <thead><tr><th>#</th><th>Page</th><th>Links out</th><th>Links in</th></tr></thead>
        <tbody>{corpus.docs.map((d) => <tr key={d.id}><td>{d.id}</td><td>{d.title}</td><td>{d.links.length}</td><td>{inbound[d.id]}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
