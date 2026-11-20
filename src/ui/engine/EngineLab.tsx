import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Category, EngineLabState, EngineSettings, EngineView } from '../../persist/labState';
import { save, saveSoon } from '../../persist/store';
import { DEFAULT_CORPUS_SOURCE, parseCorpus } from '../../searchEngine/corpus';
import { buildIndex, type IndexStep } from '../../searchEngine/index';
import { buildEngine, search } from '../../searchEngine/search';
import { usePlayer } from '../../viz/usePlayer';
import { indexLine, INDEX_PSEUDOCODE, intersectLine, INTERSECT_PSEUDOCODE, pagerankLine, PAGERANK_PSEUDOCODE } from '../../searchEngine/pseudocode';
import { WithPseudocode } from '../Pseudocode';
import { Controls } from '../Controls';
import { Layout } from '../Layout';
import { AutocompleteView } from './AutocompleteView';
import { BM25View } from './BM25View';
import { DocumentsView } from './DocumentsView';
import { EngineInspector } from './EngineInspector';
import { IndexView } from './IndexView';
import { IntersectView } from './IntersectView';
import { linkGraph, PageRankView } from './PageRankView';
import { TryView } from './TryView';
import { TypoView } from './TypoView';

interface Props {
  initial: EngineLabState;
  active: boolean;
  view: EngineView;
  sidebar: ReactNode;
  headerActions: ReactNode;
  onSelect: (category: Category, id: string) => void;
}

const STEPPING: EngineView[] = ['index', 'intersect', 'pagerank'];

/** How a search engine works: one shared engine over editable pages, with a view per stage. */
export function EngineLab({ initial, active, view, sidebar, headerActions, onSelect }: Props) {
  const s0 = initial.settings;
  const [source, setSource] = useState<string | null>(initial.corpus);
  const [query, setQuery] = useState(s0.query);
  const [k1, setK1] = useState(s0.k1);
  const [b, setB] = useState(s0.b);
  const [damping, setDamping] = useState(s0.damping);
  const [prWeight, setPrWeight] = useState(s0.prWeight);
  const [prefix, setPrefix] = useState(s0.prefix);
  const [typoWord, setTypoWord] = useState(s0.typoWord);

  const corpus = useMemo(() => {
    const r = parseCorpus(source ?? DEFAULT_CORPUS_SOURCE);
    if (r.ok) return r.corpus;
    const fallback = parseCorpus(DEFAULT_CORPUS_SOURCE); // saved text is validated on load, so this is a safety net
    if (!fallback.ok) throw new Error(fallback.error);
    return fallback.corpus;
  }, [source]);
  const engine = useMemo(() => buildEngine(corpus, damping), [corpus, damping]);
  const log = useMemo(() => { const l: IndexStep[] = []; buildIndex(corpus.docs, l); return l; }, [corpus]);
  const result = useMemo(() => search(engine, query, { bm25: { k1, b }, pagerankWeight: prWeight }), [engine, query, k1, b, prWeight]);
  const graph = useMemo(() => linkGraph(corpus.docs), [corpus]);

  const total = view === 'index' ? log.length : view === 'intersect' ? result.intersection.steps.length : view === 'pagerank' ? engine.pagerank.iterations.length - 1 : 0;
  const resetKey = `${view}|${source === null ? 'default' : source.length}|${view === 'intersect' ? result.terms.join(' ') : ''}|${view === 'pagerank' ? damping : ''}`;
  const player = usePlayer(total, resetKey, s0.speed);
  const { pause } = player;
  useEffect(() => { if (!active) pause(); }, [active, pause]);

  const settings: EngineSettings = { view, query, k1, b, damping, prWeight, prefix, typoWord, speed: player.speed };
  const json = JSON.stringify(settings);
  useEffect(() => { saveSoon('engine-settings', settings, 300); }, [json]); // eslint-disable-line react-hooks/exhaustive-deps

  const goTo = (v: EngineView) => onSelect('engine', v);
  const applyCorpus = (src: string | null) => { setSource(src); void save('engine-corpus', src); };

  const main = (
    <div className="main engine-main">
      {view === 'try' && <TryView engine={engine} query={query} setQuery={setQuery} prWeight={prWeight} k1={k1} b={b} goTo={goTo} />}
      {view === 'index' && <WithPseudocode code={INDEX_PSEUDOCODE} line={indexLine(log[player.cursor - 1])}><IndexView docs={corpus.docs} log={log} cursor={player.cursor} /></WithPseudocode>}
      {view === 'intersect' && (
        <WithPseudocode code={INTERSECT_PSEUDOCODE} line={intersectLine(result.intersection.steps[player.cursor - 1])}>
          <IntersectView engine={engine} docs={corpus.docs} result={result} cursor={player.cursor} query={query} setQuery={setQuery} />
        </WithPseudocode>
      )}
      {view === 'bm25' && <BM25View engine={engine} docs={corpus.docs} result={result} query={query} setQuery={setQuery} />}
      {view === 'pagerank' && (
        <div className="panel">
          <WithPseudocode code={PAGERANK_PSEUDOCODE} line={pagerankLine(player.cursor, engine.pagerank.iterations.length - 1, engine.pagerank.converged)}>
            <PageRankView graph={graph} pr={engine.pagerank} cursor={player.cursor} />
          </WithPseudocode>
        </div>
      )}
      {view === 'autocomplete' && <AutocompleteView trie={engine.trie} prefix={prefix} setPrefix={setPrefix} />}
      {view === 'typo' && <TypoView vocab={engine.vocab} word={typoWord} setWord={setTypoWord} />}
      {view === 'documents' && <DocumentsView corpus={corpus} source={source ?? DEFAULT_CORPUS_SOURCE} isDefault={source === null} onApply={applyCorpus} />}
    </div>
  );

  const controls = STEPPING.includes(view) ? (
    <Controls player={player} disabled={total === 0}>
      <span className="note">
        {view === 'index' ? 'Step through every word of every page.' : view === 'intersect' ? 'Each step is one comparison of two page numbers.' : 'Each step is one round of passing rank along links.'}
      </span>
    </Controls>
  ) : (
    <div className="controls"><div className="row"><span className="note">
      {view === 'try' ? 'Type to search. Tab or Enter accepts a suggestion. Click a stage to see how it works.'
        : view === 'documents' ? 'Edit the pages, then apply. Your version is saved in this browser.'
          : 'Everything updates as you type.'}
    </span></div></div>
  );

  return (
    <Layout headerActions={headerActions} sidebar={sidebar} main={main} controls={controls}
      inspector={<EngineInspector view={view} engine={engine} result={result} log={log} cursor={player.cursor} total={total}
        k1={k1} setK1={setK1} b={b} setB={setB} damping={damping} setDamping={setDamping} prWeight={prWeight} setPrWeight={setPrWeight} prefix={prefix} />} />
  );
}
