import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { WithPseudocode } from '../Pseudocode';
import { generateArray, generateText, pickTarget } from '../../core/search/inputs';
import { getSearchAlgorithm } from '../../core/search/SearchRunner';
import type { SearchInput } from '../../core/search/types';
import { CUSTOM_ID, type SearchCustom, type SearchLabState, type SearchSettings, type SearchTab } from '../../persist/labState';
import { save, saveSoon } from '../../persist/store';
import { CanvasView } from '../../viz/CanvasView';
import { arrayRenderer, textRenderer, type ArrayFrame, type TextFrame } from '../../viz/search/SearchRenderers';
import { useSearchCompare, useSearchTrace } from '../../viz/search/useSearchTrace';
import { useCanvasTheme } from '../../viz/useCanvasTheme';
import { usePlayer } from '../../viz/usePlayer';
import { Controls } from '../Controls';
import { Layout } from '../Layout';
import { useDelayed } from '../useDelayed';
import { SearchComparePanel } from './SearchComparePanel';
import { SearchInputControls } from './SearchInputControls';
import { SearchInputPanel } from './SearchInputPanel';
import { SearchInspector } from './SearchInspector';

interface Props { initial: SearchLabState; active: boolean; algorithmId: string; sidebar: ReactNode; headerActions: ReactNode }

/** First word of a custom text (a sensible default pattern). */
const firstWord = (t: string) => (t.match(/[A-Za-z0-9]{2,}/)?.[0] ?? t.trim().slice(0, 4)) || t.slice(0, 1);

export function SearchLab({ initial, active, algorithmId, sidebar, headerActions }: Props) {
  const s0 = initial.settings;
  const [arrayGen, setArrayGen] = useState(s0.arrayGen);
  const [arrayN, setArrayN] = useState(s0.arrayN);
  const [arraySeed, setArraySeed] = useState(s0.arraySeed);
  const [target, setTarget] = useState<number | null>(s0.target);
  const [textGen, setTextGen] = useState(s0.textGen);
  const [textN, setTextN] = useState(s0.textN);
  const [textSeed, setTextSeed] = useState(s0.textSeed);
  const [pattern, setPattern] = useState<string | null>(s0.pattern);
  const [tab, setTab] = useState<SearchTab>(s0.tab);
  const [custom, setCustom] = useState<SearchCustom>(initial.custom);
  const theme = useCanvasTheme();

  const algo = getSearchAlgorithm(algorithmId);
  const kind = algo.kind;

  // Inputs are small enough to build on the main thread; the key identifies them for the worker.
  const arrayCustom = arrayGen === CUSTOM_ID && custom.array !== null;
  const values = useMemo(() => (arrayCustom ? custom.array!.values : generateArray(arrayGen === CUSTOM_ID ? 'random' : arrayGen, arrayN, arraySeed)),
    [arrayCustom, custom.array, arrayGen, arrayN, arraySeed]);
  const effectiveTarget = target ?? pickTarget(values, true, arraySeed);
  const textCustom = textGen === CUSTOM_ID && custom.text !== null;
  const generated = useMemo(() => (textCustom ? null : generateText(textGen === CUSTOM_ID ? 'prose' : textGen, textN, textSeed)), [textCustom, textGen, textN, textSeed]);
  const text = textCustom ? custom.text!.text : generated!.text;
  const defaultPattern = textCustom ? firstWord(custom.text!.text) : generated!.pattern;
  const effectivePattern = pattern ?? defaultPattern;

  const arraySrc = arrayCustom ? `custom:${custom.array!.version}` : `${arrayGen}:${arrayN}:${arraySeed}`;
  const textSrc = textCustom ? `custom:${custom.text!.version}` : `${textGen}:${textN}:${textSeed}`;
  const inputKey = kind === 'array' ? `a|${arraySrc}|${effectiveTarget}` : `t|${textSrc}|${effectivePattern}`;
  const input: SearchInput = useMemo(
    () => (kind === 'array' ? { kind, values, target: effectiveTarget } : { kind, text, pattern: effectivePattern }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- inputKey captures the parts
    [inputKey],
  );

  const trace = useSearchTrace(algorithmId, input, inputKey, null);
  const compare = useSearchCompare(input, inputKey, active && tab === 'compare');
  const ready = trace.status === 'ready';
  const runKey = `search|${algorithmId}|${inputKey}`;

  const resume = useRef(initial.playback);
  const startAt = () => {
    const r = resume.current;
    if (!ready || !r) return 0;
    resume.current = null;
    return r.runKey === runKey ? r.cursor : 0;
  };
  const player = usePlayer(ready ? trace.timeline.length : 0, trace, s0.speed, startAt);
  const frame = ready ? trace.timeline.frameAt(player.cursor) : null;
  const showPreparing = useDelayed(trace.status === 'loading', 200);
  const { pause } = player;
  useEffect(() => { if (!active) pause(); }, [active, pause]);

  const settings: SearchSettings = { algorithmId, arrayGen, arrayN, arraySeed, target, textGen, textN, textSeed, pattern, speed: player.speed, tab };
  const settingsJson = JSON.stringify(settings);
  useEffect(() => { saveSoon('search-settings', settings, 300); }, [settingsJson]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ready) saveSoon('search-playback', { runKey, cursor: player.cursor }, 1000); }, [ready, runKey, player.cursor]);

  const updateCustom = (c: SearchCustom) => { setCustom(c); void save('search-custom', c); };
  const tabButton = (id: SearchTab, label: string) => (
    <button role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>
  );
  const shownInput = ready ? trace.input : input;

  const main = (
    <div className="main">
      <div className="tabs" role="tablist">
        {tabButton('visualize', 'Visualize')}
        {tabButton('compare', 'Compare algorithms')}
        {tabButton('input', kind === 'array' ? 'Custom numbers' : 'Custom text')}
      </div>
      <div className="panel" hidden={tab !== 'visualize'}>
        <WithPseudocode code={algo.pseudocode} line={frame?.event?.line ?? -1}>
          {shownInput.kind === 'text'
            ? <CanvasView<TextFrame> renderer={textRenderer} label="The text, with the pattern aligned underneath"
                frame={{ input: shownInput, state: frame?.state ?? null, event: frame?.event, algorithmId: ready ? algorithmId : '', theme }} />
            : <CanvasView<ArrayFrame> renderer={arrayRenderer} label="The sorted array and the range still being searched"
                frame={{ input: shownInput, state: frame?.state ?? null, event: frame?.event, theme }} />}
          {trace.status === 'error' && <p className="error overlay">{trace.error}</p>}
          {showPreparing && <p className="note overlay">Preparing run…</p>}
        </WithPseudocode>
      </div>
      <div className="panel" hidden={tab !== 'compare'}><SearchComparePanel state={compare} /></div>
      <div className="panel" hidden={tab !== 'input'}>
        <SearchInputPanel kind={kind} custom={custom}
          onUseArray={(v, t) => { updateCustom({ ...custom, array: { version: Date.now(), values: v, text: t } }); setArrayGen(CUSTOM_ID); setTarget(null); setTab('visualize'); }}
          onUseText={(t) => { updateCustom({ ...custom, text: { version: Date.now(), text: t } }); setTextGen(CUSTOM_ID); setPattern(null); setTab('visualize'); }} />
      </div>
    </div>
  );

  const isArray = kind === 'array';
  return (
    <Layout
      headerActions={headerActions}
      sidebar={sidebar}
      main={main}
      inspector={
        <SearchInspector algo={algo} input={ready ? trace.input : null} cursor={player.cursor} total={player.total}
          state={frame?.state ?? null} counters={frame?.counters ?? null} event={frame?.event}
          matches={ready ? trace.matches : null} summary={ready ? trace.summary : null} wallMs={ready ? trace.wallMs : null} />
      }
      controls={
        <Controls player={player} disabled={!ready || tab !== 'visualize'}>
          <SearchInputControls kind={kind}
            generatorId={isArray ? arrayGen : textGen}
            setGeneratorId={(id) => { if (isArray) { setArrayGen(id); setTarget(null); } else { setTextGen(id); setPattern(null); } }}
            n={isArray ? arrayN : textN} setN={(n) => (isArray ? setArrayN(n) : setTextN(n))}
            seed={isArray ? arraySeed : textSeed} setSeed={(s) => { if (isArray) { setArraySeed(s); setTarget(null); } else { setTextSeed(s); setPattern(null); } }}
            customLabel={isArray ? (custom.array ? `Custom (${custom.array.values.length.toLocaleString()} numbers)` : null) : (custom.text ? `Custom (${custom.text.text.length.toLocaleString()} characters)` : null)}
            target={effectiveTarget} setTarget={setTarget} pickTarget={(present) => setTarget(pickTarget(values, present, Math.floor(Math.random() * 2 ** 31)))}
            pattern={effectivePattern} patternIsDefault={pattern === null} setPattern={setPattern} />
        </Controls>
      }
    />
  );
}
