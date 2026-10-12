import { useEffect, useMemo, useRef, useState } from 'react';
import { getSort } from './core/registry';
import { CUSTOM_ID, type CustomInput, type LabState, type Settings, type Tab } from './persist/labState';
import { clearAll, flushPending, save, saveSoon } from './persist/store';
import { BenchPanel } from './ui/BenchPanel';
import { Controls } from './ui/Controls';
import { CustomInputPanel } from './ui/CustomInputPanel';
import { Inspector } from './ui/Inspector';
import { Layout } from './ui/Layout';
import { Sidebar } from './ui/Sidebar';
import { ArrayView } from './viz/ArrayView';
import type { TraceSource } from './viz/traceJob';
import { usePlayer } from './viz/usePlayer';
import { useTrace } from './viz/useTrace';

const EMPTY = new Float64Array(0);

/** True only after `flag` has stayed true for `ms` (avoids flashing "Preparing…" on fast runs). */
function useDelayed(flag: boolean, ms: number): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!flag) { setShown(false); return; }
    const t = setTimeout(() => setShown(true), ms);
    return () => clearTimeout(t);
  }, [flag, ms]);
  return shown;
}

export default function App({ initial }: { initial: LabState }) {
  const [algorithmId, setAlgorithmId] = useState(initial.settings.algorithmId);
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
  const showPreparing = useDelayed(trace.status === 'loading', 200);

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

  const resetLab = async () => {
    if (!window.confirm('Clear your saved custom input, settings and benchmark results?')) return;
    flushPending();
    await clearAll();
    window.location.reload();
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
      </div>
      {/* Panels stay mounted so pasted text and benchmark runs survive tab switches. */}
      <div className="panel" hidden={tab !== 'visualize'}>
        {trace.status === 'error'
          ? <p className="error">{trace.error}</p>
          : <>
              <ArrayView frame={{ values: frame?.values ?? EMPTY, last: frame?.last, done }} />
              {showPreparing && <p className="note overlay">Preparing run…</p>}
            </>}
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
      headerActions={
        <span className="header-actions">
          <span className="note">{initial.persistent ? 'Your work is saved in this browser' : 'Not saved: browser storage is off'}</span>
          {initial.persistent && <button onClick={() => void resetLab()}>Clear saved data</button>}
        </span>
      }
      sidebar={<Sidebar algorithmId={algorithmId} onSelect={setAlgorithmId} />}
      main={main}
      inspector={
        <Inspector algo={algo} n={usingCustom ? custom.values.length : n} seed={usingCustom ? null : seed}
          cursor={player.cursor} total={player.total} metrics={frame?.metrics ?? null} last={frame?.last}
          wallMs={ready ? trace.wallMs : null} sorted={ready && done ? trace.sorted : null} />
      }
      controls={
        <Controls player={player} disabled={!ready || tab !== 'visualize'} customN={custom?.values.length ?? null}
          generatorId={generatorId} setGeneratorId={setGeneratorId} n={n} setN={setN} seed={seed} setSeed={setSeed} />
      }
    />
  );
}
