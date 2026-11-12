import type { EngineView } from '../../persist/labState';
import type { IndexStep } from '../../searchEngine/index';
import type { Engine, SearchResult } from '../../searchEngine/search';
import { SaturationChart } from './BM25View';
import { fmt, int } from './common';
import { describeIndexStep } from './IndexView';
import { describeMerge } from './IntersectView';
import { COMPLETIONS } from './AutocompleteView';

interface Props {
  view: EngineView;
  engine: Engine;
  result: SearchResult;
  log: readonly IndexStep[];
  cursor: number;
  total: number;
  k1: number; setK1: (x: number) => void;
  b: number; setB: (x: number) => void;
  damping: number; setDamping: (x: number) => void;
  prWeight: number; setPrWeight: (x: number) => void;
  prefix: string;
}

function Slider({ label, value, min, max, step, onChange, hint }: { label: string; value: number; min: number; max: number; step: number; onChange: (x: number) => void; hint: string }) {
  return (
    <label className="slider">
      <span>{label} <strong>{value.toFixed(2)}</strong></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="note">{hint}</span>
    </label>
  );
}

export function EngineInspector(p: Props) {
  const { engine, result, view } = p;
  const docs = engine.corpus.docs;
  const notReal = <p className="note">The core ideas only: real engines add crawling, sharding across machines, compression, phrase and field matching, freshness, and learned ranking.</p>;

  if (view === 'index') {
    const done = p.log.slice(0, p.cursor);
    const stops = done.filter((s) => s.kind === 'stop').length;
    return (
      <div className="inspector">
        <h3>Inverted index</h3>
        <p className="note">Reads every page word by word and records, for each term, which pages contain it and how often. A query then looks up its words instead of scanning every page.</p>
        <dl>
          <dt>Step</dt><dd>{int(p.cursor)} / {int(p.total)}</dd>
          <dt>Now</dt><dd>{describeIndexStep(done[done.length - 1], docs)}</dd>
          <dt>Words read</dt><dd>{int(done.length)}</dd>
          <dt>Stop words skipped</dt><dd>{int(stops)}</dd>
          <dt>Terms</dt><dd>{int(done.filter((s) => s.kind === 'new-term').length)}</dd>
          <dt>Postings</dt><dd>{int(done.filter((s) => s.kind === 'new-term' || s.kind === 'new-posting').length)}</dd>
        </dl>
        <p className="note">Posting lists stay sorted by page number because pages are read in order. That is what makes the next step, intersection, a simple merge.</p>
      </div>
    );
  }
  if (view === 'intersect') {
    const X = result.intersection;
    return (
      <div className="inspector">
        <h3>Posting-list intersection</h3>
        <p className="note">Pages with every word = the intersection of the words&rsquo; posting lists. Two pointers walk two sorted lists; the smaller page number can&rsquo;t be in the other list, so its pointer moves.</p>
        <dl>
          <dt>Step</dt><dd>{int(p.cursor)} / {int(p.total)}</dd>
          <dt>Now</dt><dd>{describeMerge(X.steps[p.cursor - 1])}</dd>
          <dt>Comparisons</dt><dd>{int(p.cursor)}</dd>
          <dt>Result</dt><dd>{p.cursor >= p.total ? `${X.result.length} page${X.result.length === 1 ? '' : 's'}` : '…'}</dd>
        </dl>
        <p className="note">Shortest lists go first: the running result can only shrink, so later merges are cheap, and an empty result stops the work early. Merging two lists costs at most their combined length.</p>
      </div>
    );
  }
  if (view === 'bm25') {
    return (
      <div className="inspector">
        <h3>BM25</h3>
        <p className="note">For each query term: <em>rarity</em> × <em>saturated count</em>, summed.</p>
        <p className="formula">idf · tf·(k1 + 1) / (tf + k1·(1 − b + b·len/avg))</p>
        <Slider label="k1" value={p.k1} min={0} max={3} step={0.05} onChange={p.setK1} hint="How long repeats keep helping. 0 = only presence counts." />
        <Slider label="b" value={p.b} min={0} max={1} step={0.05} onChange={p.setB} hint="How much long pages are discounted. 0 = length ignored." />
        <SaturationChart k1={p.k1} b={p.b} />
        <p className="note">Average page length: {fmt(engine.index.avgLength, 1)} terms. Defaults: k1 = 1.2, b = 0.75.</p>
      </div>
    );
  }
  if (view === 'pagerank') {
    const pr = engine.pagerank, it = Math.min(p.cursor, pr.iterations.length - 1), ranks = pr.iterations[it];
    const order = [...ranks.keys()].sort((a, b) => ranks[b] - ranks[a]);
    const max = Math.max(...ranks);
    return (
      <div className="inspector">
        <h3>PageRank</h3>
        <p className="note">A random surfer follows a link with probability d, or jumps to any page. Each round, every page passes its rank along its links. Numbers on the graph are ranks in %.</p>
        <Slider label="Damping d" value={p.damping} min={0} max={0.95} step={0.05} onChange={p.setDamping} hint="0.85 is the classic value. 0 = every page equal." />
        <dl>
          <dt>Iteration</dt><dd>{it} / {pr.iterations.length - 1}</dd>
          <dt>Change</dt><dd>{it === 0 ? 'start: every page 1/n' : pr.deltas[it].toExponential(2)}</dd>
          <dt>Converged</dt><dd>{pr.converged ? `after ${pr.iterations.length - 1} rounds` : 'not within the limit'}</dd>
        </dl>
        <ol className="rank-list">
          {order.map((u) => (
            <li key={u}><span className="rank-name">{docs[u].title}</span><span className="bar-cell"><span className="bar" style={{ width: `${(100 * ranks[u]) / max}%` }} /><span>{fmt(ranks[u] * 100, 1)}%</span></span></li>
          ))}
        </ol>
      </div>
    );
  }
  if (view === 'autocomplete') {
    const words = [...engine.index.surface.keys()].length;
    const c = engine.trie.complete(p.prefix.toLowerCase().replace(/[^a-z0-9]/g, ''), COMPLETIONS);
    return (
      <div className="inspector">
        <h3>Autocomplete with a trie</h3>
        <p className="note">Each word is a path from the root, one letter per node, so words with a common start share nodes. Typing walks down one node per letter; every word below that node is a completion.</p>
        <dl>
          <dt>Words</dt><dd>{int(words)}</dd>
          <dt>Trie nodes</dt><dd>{int(engine.trie.size)} (vs {int([...engine.index.surface.keys()].join('').length)} letters)</dd>
          <dt>Prefix walk</dt><dd>{c.path.length - 1} node{c.path.length === 2 ? '' : 's'}</dd>
          <dt>Nodes searched</dt><dd>{int(c.visited)}</dd>
        </dl>
        <p className="note">Suggestions are the most frequent words below the node. Real engines store the top few at every node, so they never search the subtree, and rank by what people actually search for.</p>
      </div>
    );
  }
  if (view === 'typo') {
    return (
      <div className="inspector">
        <h3>Typo tolerance</h3>
        <p className="note">A query word that isn&rsquo;t in the index is replaced by the closest indexed term, measured by edit distance: the fewest insertions, deletions and substitutions.</p>
        <p className="note">Comparing against every term is wasteful. Two words whose lengths differ by k need at least k edits, so most terms are skipped without computing anything. Real engines go further with tries or n-gram indexes that only visit close words.</p>
        {notReal}
      </div>
    );
  }
  if (view === 'documents') {
    return (
      <div className="inspector">
        <h3>The documents</h3>
        <dl>
          <dt>Pages</dt><dd>{docs.length}</dd>
          <dt>Links</dt><dd>{int(docs.reduce((s, d) => s + d.links.length, 0))}</dd>
          <dt>Terms</dt><dd>{int(engine.index.postings.size)}</dd>
        </dl>
        <p className="note">Try adding a page that many others link to, and watch it climb in PageRank; or one that repeats a word, and watch BM25 saturate.</p>
      </div>
    );
  }
  return (
    <div className="inspector">
      <h3>A tiny search engine</h3>
      <p className="note">{docs.length} pages, {int(engine.index.postings.size)} terms. Each stage in the strip opens its own view.</p>
      <Slider label="PageRank weight" value={p.prWeight} min={0} max={1} step={0.05} onChange={p.setPrWeight} hint="0 = text relevance only; 1 = link authority only." />
      <ol className="steps-list">
        <li><strong>Autocomplete</strong> suggests words from a trie as you type.</li>
        <li><strong>Typos</strong> are fixed with edit distance.</li>
        <li><strong>The inverted index</strong> gives each word&rsquo;s posting list.</li>
        <li><strong>Intersection</strong> keeps pages with every word.</li>
        <li><strong>BM25</strong> scores how well the text matches; <strong>PageRank</strong> how well linked the page is.</li>
      </ol>
      {notReal}
    </div>
  );
}
