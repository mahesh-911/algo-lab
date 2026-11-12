import type { DocScore } from '../../searchEngine/bm25';
import type { Doc } from '../../searchEngine/corpus';
import { shown, type Engine, type SearchResult } from '../../searchEngine/search';
import { fmt, QueryBox } from './common';

export function BM25View({ engine, docs, result, query, setQuery }: { engine: Engine; docs: readonly Doc[]; result: SearchResult; query: string; setQuery: (q: string) => void }) {
  const scores: DocScore[] = [...result.hits.map((h) => h.bm25)].sort((a, b) => b.total - a.total);
  const max = Math.max(1e-9, ...scores.map((s) => s.total));
  return (
    <div className="engine-bm25">
      <div className="row"><QueryBox value={query} onChange={setQuery} label="Query" placeholder="e.g. search engine" /></div>
      {!result.terms.length ? <p className="note">Type a query with at least one indexed word.</p> : (
        <div className="table-wrap">
          <table className="compare bm25-table">
            <thead>
              <tr>
                <th rowSpan={2}>Page</th><th rowSpan={2}>Length</th>
                {result.terms.map((t) => <th key={t} colSpan={2}>{shown(engine, t)}</th>)}
                <th rowSpan={2}>BM25</th>
              </tr>
              <tr>{result.terms.map((t) => [<th key={`${t}tf`}>times</th>, <th key={`${t}s`}>score</th>])}</tr>
            </thead>
            <tbody>
              {scores.map((s) => (
                <tr key={s.doc}>
                  <td>{docs[s.doc].title}</td>
                  <td>{s.length}</td>
                  {s.terms.map((t) => [<td key={`${t.term}tf`}>{t.tf}</td>, <td key={`${t.term}s`}>{fmt(t.score)}</td>])}
                  <td className="bar-cell"><span className="bar" style={{ width: `${(100 * s.total) / max}%` }} /><span>{fmt(s.total)}</span></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Rarity (idf)</td><td />
                {result.terms.map((t) => {
                  const ts = scores[0]?.terms.find((x) => x.term === t);
                  return [<td key={`${t}df`} className="muted">{ts ? `${ts.df} pages` : ''}</td>, <td key={`${t}idf`}>{ts ? fmt(ts.idf) : ''}</td>];
                })}
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {result.mode === 'any' && <p className="note">No page has every word, so this ranks pages with any of them.</p>}
    </div>
  );
}

/** How the score for one term grows with its count, for documents of different lengths. */
export function SaturationChart({ k1, b }: { k1: number; b: number }) {
  const W = 260, H = 140, pad = 26, maxTf = 10;
  const yMax = k1 + 1;
  const lines = [{ rel: 0.5, label: '½ avg length', dash: '4 3' }, { rel: 1, label: 'avg length', dash: '' }, { rel: 2, label: '2× avg', dash: '1 3' }];
  const x = (tf: number) => pad + (tf / maxTf) * (W - pad - 8);
  const y = (v: number) => H - pad - (v / Math.max(1e-9, yMax)) * (H - pad - 10);
  const path = (rel: number) => Array.from({ length: 41 }, (_, i) => {
    const tf = (i / 40) * maxTf, norm = 1 - b + b * rel;
    const v = tf === 0 ? 0 : (tf * (k1 + 1)) / (tf + k1 * norm);
    return `${i ? 'L' : 'M'}${x(tf).toFixed(1)},${y(v).toFixed(1)}`;
  }).join('');
  return (
    <figure className="sat-figure">
    <svg className="sat-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Term score against count for k1 = ${k1}, b = ${b}`}>
      <line x1={pad} y1={H - pad} x2={W - 8} y2={H - pad} className="axis" />
      <line x1={pad} y1={10} x2={pad} y2={H - pad} className="axis" />
      <line x1={pad} y1={y(yMax)} x2={W - 8} y2={y(yMax)} className="limit" />
      <text x={W - 8} y={y(yMax) - 3} textAnchor="end" className="tick">limit k1 + 1 = {fmt(yMax, 1)}</text>
      {lines.map((l) => <path key={l.rel} d={path(l.rel)} className="curve" strokeDasharray={l.dash} />)}
      {[0, 5, 10].map((t) => <text key={t} x={x(t)} y={H - pad + 13} textAnchor="middle" className="tick">{t}</text>)}
      <text x={(W + pad) / 2} y={H - 2} textAnchor="middle" className="tick">times the word appears</text>
    </svg>
    <figcaption className="sat-legend">
      {lines.map((l) => (
        <span key={l.rel}><svg width="22" height="8" aria-hidden="true"><line x1="0" y1="4" x2="22" y2="4" className="curve" strokeDasharray={l.dash} /></svg>{l.label}</span>
      ))}
    </figcaption>
    </figure>
  );
}
