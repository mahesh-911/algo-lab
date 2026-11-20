import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { WithPseudocode } from '../Pseudocode';
import { generatorsFor } from '../../core/dp/generators';
import { getDPAlgorithm } from '../../core/dp/DPRunner';
import type { DPKind } from '../../core/dp/types';
import { CUSTOM_ID, type DPCustomByKind, type DPCustomInput, type DPLabState, type DPSettings, type DPTab } from '../../persist/labState';
import { save, saveSoon } from '../../persist/store';
import type { DPSource } from '../../viz/dp/dpTraceJob';
import { DPView } from '../../viz/dp/DPView';
import { dpSourceKey, useDPTrace } from '../../viz/dp/useDPTrace';
import { usePlayer } from '../../viz/usePlayer';
import { Controls } from '../Controls';
import { Layout } from '../Layout';
import { useDelayed } from '../useDelayed';
import { DPInputControls } from './DPInputControls';
import { DPInputPanel } from './DPInputPanel';
import { DPInspector } from './DPInspector';

interface Props {
  initial: DPLabState;
  active: boolean;
  algorithmId: string;
  sidebar: ReactNode;
  headerActions: ReactNode;
}

export function DPLab({ initial, active, algorithmId, sidebar, headerActions }: Props) {
  const s0 = initial.settings;
  const [generatorByKind, setGeneratorByKind] = useState(s0.generatorByKind);
  const [sizeByKind, setSizeByKind] = useState(s0.sizeByKind);
  const [seed, setSeed] = useState(s0.seed);
  const [tab, setTab] = useState<DPTab>(s0.tab);
  const [custom, setCustom] = useState<DPCustomByKind>(initial.custom);

  const algo = getDPAlgorithm(algorithmId);
  const kind: DPKind = algo.kind;
  const generatorId = generatorByKind[kind];
  const kindCustom = custom[kind];
  const usingCustom = generatorId === CUSTOM_ID && kindCustom !== undefined;
  const size = Math.min(sizeByKind[kind], algo.maxSize);

  const source: DPSource = useMemo(
    () => (usingCustom
      ? { kind: 'custom', input: kindCustom.input, version: kindCustom.version }
      : { kind: 'generated', generatorId: generatorId === CUSTOM_ID ? generatorsFor(kind)[0].id : generatorId, size, seed }),
    [usingCustom, kindCustom, generatorId, kind, size, seed],
  );
  const trace = useDPTrace(algorithmId, source);
  const ready = trace.status === 'ready';
  const runKey = `dp|${algorithmId}|${dpSourceKey(source)}`;

  const resume = useRef(initial.playback);
  const startAt = () => {
    const r = resume.current;
    if (!ready || !r) return 0;
    resume.current = null;
    return r.runKey === runKey ? r.cursor : 0;
  };
  const player = usePlayer(ready ? trace.timeline.length : 0, trace, s0.speed, startAt);
  const frame = ready ? trace.timeline.frameAt(player.cursor) : null;
  const done = ready && player.cursor >= trace.timeline.length;
  const showPreparing = useDelayed(trace.status === 'loading', 200);
  const { pause } = player;
  useEffect(() => { if (!active) pause(); }, [active, pause]);

  // ---- persistence ----
  const settings: DPSettings = { algorithmId, generatorByKind, sizeByKind, seed, speed: player.speed, tab };
  const settingsJson = JSON.stringify(settings);
  useEffect(() => { saveSoon('dp-settings', settings, 300); }, [settingsJson]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ready) saveSoon('dp-playback', { runKey, cursor: player.cursor }, 1000); }, [ready, runKey, player.cursor]);

  const setGeneratorId = (id: string) => setGeneratorByKind((g) => ({ ...g, [kind]: id }));
  const setSize = (n: number) => setSizeByKind((m) => ({ ...m, [kind]: n }));
  const useCustom = (c: Omit<DPCustomInput, 'version'>) => {
    const next = { ...custom, [kind]: { ...c, version: Date.now() } };
    setCustom(next);
    void save('dp-custom', next);
    setGeneratorId(CUSTOM_ID);
    setTab('visualize');
  };

  const tabButton = (id: DPTab, label: string) => (
    <button role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>
  );

  const main = (
    <div className="main">
      <div className="tabs" role="tablist">
        {tabButton('visualize', 'Visualize')}
        {tabButton('input', 'Custom input')}
      </div>
      <div className="panel" hidden={tab !== 'visualize'}>
        <WithPseudocode code={algo.pseudocode} line={frame?.event?.line ?? -1}>
          <DPView frame={{ shape: trace.shape, state: frame?.state ?? null, event: frame?.event, showVisits: algo.showVisits ?? false }} />
          {trace.status === 'error' && <p className="error overlay">{trace.error}</p>}
          {showPreparing && <p className="note overlay">Preparing run…</p>}
        </WithPseudocode>
      </div>
      <div className="panel" hidden={tab !== 'input'}>
        <DPInputPanel key={kind} algo={algo} current={kindCustom} onUse={useCustom} />
      </div>
    </div>
  );

  return (
    <Layout
      headerActions={headerActions}
      sidebar={sidebar}
      main={main}
      inspector={
        <DPInspector algo={algo} input={ready ? trace.input : null} shape={trace.shape} cursor={player.cursor} total={player.total}
          counters={frame?.counters ?? null} event={frame?.event} summary={ready && done ? trace.summary : null}
          wallMs={ready ? trace.wallMs : null} />
      }
      controls={
        <Controls player={player} disabled={!ready || tab !== 'visualize'}>
          <DPInputControls algo={algo} generatorId={generatorId} setGeneratorId={setGeneratorId}
            size={size} setSize={setSize} seed={seed} setSeed={setSeed} custom={kindCustom} />
        </Controls>
      }
    />
  );
}
