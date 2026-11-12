import { useMemo, useState } from 'react';
import type { EngineView } from '../../persist/labState';
import { search, shown, type Engine } from '../../searchEngine/search';
import { tokenize } from '../../searchEngine/text';
import { fmt, int, SnippetText } from './common';

interface Props {
  engine: Engine;
  query: string;
  setQuery: (q: string) => void;
  prWeight: number;
  k1: number; b: number;
  goTo: (v: EngineView) => void;
}

/** The last word being typed, for autocomplete. */
function lastWord(q: string): { word: string; start: number } {
  const m = /([a-z0-9]+)$/i.exec(q);
  return m ? { word: m[1].toLowerCase(), start: m.index } : { word: '', start: q.length };
}

export function TryView({ engine, query, setQuery, prWeight, k1, b, goTo }: Props) {
  const result = useMemo(() => search(engine, query, { pagerankWeight: prWeight, bm25: { k1, b } }), [engine, query, prWeight, k1, b]);
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [sel, setSel] = useState(-1);
  const { word, start } = lastWord(query);
  const suggestions = useMemo(() => (word.length ? engine.trie.complete(word, 6).results.filter((r) => r.word !== word) : []), [engine, word]);
  const showSuggest = focused && suggestions.length > 0 && /[a-z0-9]$/i.test(query);
  const accept = (w: string) => { setQuery(`${query.slice(0, start)}${w} `); setSel(-1); };
  const fixed = result.words.filter((x) => x.correction);
  const dropped = result.words.filter((x) => x.used === null);
  const didYouMean = fixed.length ? result.words.map((x) => (x.used ? (x.correction ? shown(engine, x.used) : x.raw) : '')).filter(Boolean).join(' ') : null;
  const stopCount = tokenize(query).filter((t) => t.term === null).length;

  const stage = (label: string, value: string, view: EngineView | null) => (
    <button className="stage" disabled={!view} onClick={() => view && goTo(view)}>
      <span className="stage-value">{value}</span>
      <span className="stage-label">{label}</span>
    </button>
  );

  return (
    <div className="engine-try">
      <div className="search-row">
        <div className="suggest-wrap">
          <input className="query-box big" type="search" value={query} spellCheck={false} placeholder="Search the pages, e.g. shortest path"
            aria-label="Search query" aria-autocomplete="list" aria-expanded={showSuggest}
            onChange={(e) => { setQuery(e.target.value.slice(0, 200)); setSel(-1); }}
            onFocus={() => setFocused(true)} onBlur={() => setTimeout(() => setFocused(false), 120)}
            onKeyDown={(e) => {
              if (!showSuggest) return;
              if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(suggestions.length - 1, s + 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(-1, s - 1)); }
              else if ((e.key === 'Tab' || e.key === 'Enter') && sel >= 0) { e.preventDefault(); accept(suggestions[sel].word); }
              else if (e.key === 'Escape') setFocused(false);
            }} />
          {showSuggest && (
            <ul className="suggest" role="listbox" aria-label="Completions from the trie">
              {suggestions.map((s, i) => (
                <li key={s.word} role="option" aria-selected={i === sel} className={i === sel ? 'sel' : ''} onMouseDown={(e) => { e.preventDefault(); accept(s.word); }}>
                  <strong>{word}</strong>{s.word.slice(word.length)} <span className="muted">{int(s.count)}×</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="pipeline" aria-label="What happened to your query">
        {stage('words', int(result.words.length + stopCount), null)}
        <span className="arrow">→</span>
        {stage(`stop word${stopCount === 1 ? '' : 's'} dropped`, int(stopCount), 'index')}
        <span className="arrow">→</span>
        {stage(`typo${fixed.length === 1 ? '' : 's'} fixed`, int(fixed.filter((x) => x.used).length), 'typo')}
        <span className="arrow">→</span>
        {stage('posting lists', result.lists.map((l) => l.length).join(' ∩ ') || '0', 'intersect')}
        <span className="arrow">→</span>
        {stage(result.mode === 'any' ? 'pages with any word' : 'pages with every word', int(result.hits.length), 'intersect')}
        <span className="arrow">→</span>
        {stage('ranked by BM25 + PageRank', result.hits.length ? '✓' : '–', 'bm25')}
      </div>

      {didYouMean && <p className="didyoumean">Searching for <strong>{didYouMean}</strong> instead ({fixed.filter((x) => x.used).map((x) => `${x.raw} → ${shown(engine, x.used!)}`).join(', ')}).</p>}
      {dropped.length > 0 && <p className="note">No page has anything close to {dropped.map((x) => `“${x.raw}”`).join(', ')}, so it was ignored.</p>}
      {result.mode === 'any' && <p className="note">No page has every word, so these pages have at least one of them.</p>}
      {result.mode === 'none' && query.trim() && <p className="note">Nothing to search for: {stopCount ? 'stop words like “the” aren’t indexed' : 'no page matches'}.</p>}

      <ol className="results">
        {result.hits.map((h) => (
          <li key={h.doc}>
            <div className="result-title">{h.title}</div>
            <div className="result-snippet"><SnippetText snippet={h.snippet} /></div>
            <div className="result-why">
              <span>score {fmt(h.score)}</span>
              <span className="muted">= {fmt(1 - prWeight, 1)} × text {fmt(h.bm25.total)} (BM25) + {fmt(prWeight, 1)} × links {fmt(h.pagerank * 100, 1)}% (PageRank), each scaled to the best match</span>
              <button className="link-btn" onClick={() => setOpen(open === h.doc ? null : h.doc)}>{open === h.doc ? 'hide' : 'why?'}</button>
            </div>
            {open === h.doc && (
              <table className="why-table">
                <thead><tr><th>Term</th><th>Times here</th><th>Pages with it</th><th>Rarity (idf)</th><th>Contribution</th></tr></thead>
                <tbody>
                  {h.bm25.terms.map((t) => (
                    <tr key={t.term}><td>{shown(engine, t.term)}</td><td>{t.tf}</td><td>{t.df} / {engine.index.docCount}</td><td>{fmt(t.idf)}</td><td>{fmt(t.score)}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
