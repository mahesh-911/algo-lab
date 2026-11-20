import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { WithPseudocode } from './Pseudocode';
import { getSort } from '../core/registry';
import { CUSTOM_ID, type CustomInput, type LabState, type Settings, type Tab } from '../persist/labState';
import { save, saveSoon } from '../persist/store';
import { ArrayView } from '../viz/ArrayView';
import { CanvasView } from '../viz/CanvasView';
import { layoutTree, recursionRenderer, type RecursionFrame } from '../viz/dc/RecursionTree';
import { sortCallStatus, sortCurrentCall, sortRecursion } from '../viz/sortRecursion';
import { useCanvasTheme } from '../viz/useCanvasTheme';
import type { TraceSource } from '../viz/traceJob';
import { usePlayer } from '../viz/usePlayer';
import { useTrace } from '../viz/useTrace';
import { BenchPanel } from './BenchPanel';
import { Controls } from './Controls';
import { CustomInputPanel } from './CustomInputPanel';
import { Inspector } from './Inspector';
import { Layout } from './Layout';
import { SortInputControls } from './SortInputControls';
import { useDelayed } from './useDelayed';

const EMPTY = new Float64Array(0);

interface Props {
  initial: LabState;
  active: boolean;
  algorithmId: string;
  sidebar: ReactNode;
  headerActions: ReactNode;
}

export function SortingLab({ initial, active, algorithmId, sidebar, headerActions }: Props) {
  const [generatorId, setGeneratorId] = useState(initial.settings.generatorId);
  const [n, setN] = useState(initial.settings.n);
  const [seed, setSeed] = useState(initial.settings.seed);
  const [tab, setTab] = useState<Tab>(initial.settings.tab);
  const [custom, setCustom] = useState<CustomInput | null>(initial.custom);

  const algo = getSort(algorithmId);
  const usingCustom = generatorId === CUSTOM_ID && custom !== null;

  const source: TraceSource = useMemo(
    () => (usingCustom
      ? { kind: 'custom', values: custom.values, version: custom.version }
      : { kind: 'generated', generatorId: generatorId === CUSTOM_ID ? 'random' : generatorId, n, seed }),
    [usingCustom, custom, generatorId, n, seed],
  );
  const runKey = `${algorithmId}|${source.kind === 'custom' ? `custom:${source.version}` : `${source.generatorId}:${source.n}:${source.seed}`}`;
  const trace = useTrace(algorithmId, source);
  const ready = trace.status === 'ready';

  // Resume the saved playback position once, for the first run that matches it.
  const resume = useRef(initial.playback);
  const startAt = () => {
    const r = resume.current;
    if (!ready || !r) return 0;
    resume.current = null;
    return r.runKey === runKey ? r.cursor : 0;
  };

  const player = usePlayer(ready ? trace.timeline.length : 0, trace, initial.settings.speed, startAt);
  const frame = ready ? trace.timeline.frameAt(player.cursor) : null;
  const done = ready && player.cursor >= trace.timeline.length;
  // merge and quick sort can also show their recursion tree, rebuilt from the ranges they announce
  const recursive = ['merge', 'quick', 'quick-middle'].includes(algorithmId);
  const [view, setView] = useState<'bars' | 'tree'>('bars');
  const showTree = recursive && view === 'tree';
  const theme = useCanvasTheme();
  const tree = useMemo(() => (ready && recursive ? sortRecursion(trace.tape) : null), [ready, recursive, trace]);
  const treeLayout = useMemo(() => (tree ? layoutTree(tree.nodes) : null), [tree]);
  const showPreparing = useDelayed(trace.status === 'loading', 200);
  const { pause } = player;
  useEffect(() => { if (!active) pause(); }, [active, pause]);

  // ---- persistence ----
  const settings: Settings = { algorithmId, generatorId, n, seed, speed: player.speed, tab };
  const settingsJson = JSON.stringify(settings);
  useEffect(() => { saveSoon('settings', settings, 300); }, [settingsJson]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ready) saveSoon('playback', { runKey, cursor: player.cursor }, 1000); }, [ready, runKey, player.cursor]);

  const useCustom = (values: number[]) => {
    const c: CustomInput = { version: Date.now(), values: Float64Array.from(values) };
    setCustom(c);
    void save('custom', c);
    setGeneratorId(CUSTOM_ID);
    setTab('visualize');
  };

  const tabButton = (id: Tab, label: string) => (
    <button role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>
  );

  const main = (
    <div className="main">
      <div className="tabs" role="tablist">
        {tabButton('visualize', 'Visualize')}
        {tabButton('input', 'Custom input')}
        {tabButton('benchmark', 'Benchmark')}
        {recursive && tab === 'visualize' && (
          <span className="view-toggle" role="group" aria-label="View">
            <button className={view === 'bars' ? 'chip active' : 'chip'} aria-pressed={view === 'bars'} onClick={() => setView('bars')}>Bars</button>
            <button className={view === 'tree' ? 'chip active' : 'chip'} aria-pressed={view === 'tree'} onClick={() => setView('tree')}>Recursion tree</button>
          </span>
        )}
      </div>
      {/* Panels stay mounted so pasted text and benchmark runs survive tab switches. */}
      <div className="panel" hidden={tab !== 'visualize'}>
        <WithPseudocode code={algo.pseudocode} line={frame?.line ?? -1}>
          {trace.status === 'error'
            ? <p className="error">{trace.error}</p>
            : <>
                {showTree && tree && treeLayout
                  ? <CanvasView<RecursionFrame> renderer={recursionRenderer} label="Recursion tree: one box per sub-array the sort works on"
                      frame={{ nodes: tree.nodes, layout: treeLayout, theme, current: sortCurrentCall(tree, player.cursor), status: (i) => sortCallStatus(tree, i, player.cursor) }} />
                  : <ArrayView frame={{ values: frame?.values ?? EMPTY, last: frame?.last, done }} />}
                {showPreparing && <p className="note overlay">Preparing run…</p>}
              </>}
        </WithPseudocode>
      </div>
      <div className="panel" hidden={tab !== 'input'}>
        <CustomInputPanel current={custom ? custom.values.length : null} onUse={useCustom} />
      </div>
      <div className="panel" hidden={tab !== 'benchmark'}>
        <BenchPanel seed={seed} custom={custom} initial={initial.bench} />
      </div>
    </div>
  );

  return (
    <Layout
      headerActions={headerActions}
      sidebar={sidebar}
      main={main}
      inspector={
        <Inspector algo={algo} n={usingCustom ? custom.values.length : n} seed={usingCustom ? null : seed}
          cursor={player.cursor} total={player.total} metrics={frame?.metrics ?? null} last={frame?.last}
          wallMs={ready ? trace.wallMs : null} sorted={ready && done ? trace.sorted : null} />
      }
      controls={
        <Controls player={player} disabled={!ready || tab !== 'visualize'}>
          <SortInputControls customN={custom?.values.length ?? null}
            generatorId={generatorId} setGeneratorId={setGeneratorId} n={n} setN={setN} seed={seed} setSeed={setSeed} />
        </Controls>
      }
    />
  );
}
