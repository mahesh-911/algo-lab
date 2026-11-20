import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { WithPseudocode } from '../Pseudocode';
import { formatDSUOp, type DSUWorkload } from '../../core/dsu/ops';
import { getDSUVariant } from '../../core/dsu/DSURunner';
import type { DSUOp } from '../../core/dsu/types';
import { CUSTOM_ID, type DSUCustomInput, type DSULabState, type DSUSettings, type DSUTab } from '../../persist/labState';
import { save, saveSoon } from '../../persist/store';
import type { DSUSource } from '../../viz/dsu/dsuTraceJob';
import { buildForestScene } from '../../viz/dsu/forestScene';
import { dsuSourceKey, useDSUCompare, useDSUTrace } from '../../viz/dsu/useDSUTrace';
import { TreeView } from '../../viz/tree/TreeView';
import { usePlayer } from '../../viz/usePlayer';
import { Controls } from '../Controls';
import { Layout } from '../Layout';
import { useDelayed } from '../useDelayed';
import { DSUComparePanel } from './DSUComparePanel';
import { DSUInputControls } from './DSUInputControls';
import { DSUInputPanel } from './DSUInputPanel';
import { DSUInspector } from './DSUInspector';

interface Props { initial: DSULabState; active: boolean; algorithmId: string; sidebar: ReactNode; headerActions: ReactNode }

const formatWorkload = (w: DSUWorkload) => [`elements ${w.n}`, ...w.ops.map(formatDSUOp)].join('\n');

export function DSULab({ initial, active, algorithmId, sidebar, headerActions }: Props) {
  const s0 = initial.settings;
  const [generatorId, setGeneratorId] = useState(s0.generatorId);
  const [n, setN] = useState(s0.n);
  const [seed, setSeed] = useState(s0.seed);
  const [tab, setTab] = useState<DSUTab>(s0.tab);
  const [custom, setCustom] = useState<DSUCustomInput | null>(initial.custom);

  const variant = getDSUVariant(algorithmId);
  const usingCustom = generatorId === CUSTOM_ID && custom !== null;
  const source: DSUSource = useMemo(
    () => (usingCustom ? { kind: 'custom', workload: custom.workload, version: custom.version } : { kind: 'generated', generatorId: generatorId === CUSTOM_ID ? 'random' : generatorId, n, seed }),
    [usingCustom, custom, generatorId, n, seed],
  );
  const trace = useDSUTrace(algorithmId, source);
  const compare = useDSUCompare(source, active && tab === 'compare');
  const ready = trace.status === 'ready';
  const runKey = `dsu|${algorithmId}|${dsuSourceKey(source)}`;

  const resume = useRef(initial.playback);
  const pendingOp = useRef<number | null>(null);
  const startAt = () => {
    if (!ready) return 0;
    if (pendingOp.current !== null) { const i = pendingOp.current; return i < trace.opStarts.length && trace.opStarts[i] >= 0 ? trace.opStarts[i] : 0; }
    const r = resume.current;
    if (!r) return 0;
    resume.current = null;
    return r.runKey === runKey ? r.cursor : 0;
  };
  const player = usePlayer(ready ? trace.timeline.length : 0, trace, s0.speed, startAt);
  useEffect(() => {
    if (ready && pendingOp.current !== null) { pendingOp.current = null; player.play(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when a new run arrives
  }, [trace]);
  const frame = ready ? trace.timeline.frameAt(player.cursor) : null;
  const done = ready && player.cursor >= trace.timeline.length;
  const showPreparing = useDelayed(trace.status === 'loading', 200);
  const { pause } = player;
  useEffect(() => { if (!active) pause(); }, [active, pause]);

  const settings: DSUSettings = { algorithmId, generatorId, n, seed, speed: player.speed, tab };
  const settingsJson = JSON.stringify(settings);
  useEffect(() => { saveSoon('dsu-settings', settings, 300); }, [settingsJson]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ready) saveSoon('dsu-playback', { runKey, cursor: player.cursor }, 1000); }, [ready, runKey, player.cursor]);

  const useWorkload = (workload: DSUWorkload, text: string) => {
    const c: DSUCustomInput = { version: Date.now(), workload, text };
    setCustom(c);
    void save('dsu-custom', c);
    setGeneratorId(CUSTOM_ID);
  };
  const addOps = (added: DSUOp[]) => {
    if (!ready) return;
    const w = { n: trace.workload.n, ops: [...trace.workload.ops, ...added] };
    pendingOp.current = trace.workload.ops.length;
    useWorkload(w, formatWorkload(w));
    setTab('visualize');
  };

  const showRank = variant.byRank;
  const build = useCallback((st: readonly Float64Array[], w: number, h: number) => buildForestScene(st, w, h, showRank), [showRank]);
  const tweenMs = player.speed <= 20 ? Math.min(450, 800 / player.speed) : 0;
  const tabButton = (id: DSUTab, label: string) => (
    <button role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>
  );

  const main = (
    <div className="main">
      <div className="tabs" role="tablist">
        {tabButton('visualize', 'Visualize')}
        {tabButton('compare', 'Compare variants')}
        {tabButton('input', 'Custom operations')}
      </div>
      <div className="panel" hidden={tab !== 'visualize'}>
        <WithPseudocode code={variant.pseudocode} line={frame?.event?.line ?? -1}>
          <TreeView build={build} state={frame?.state ?? null} cursor={player.cursor} tweenMs={tweenMs} label="Union-find forest: each element points to its parent" />
          {trace.status === 'error' && <p className="error overlay">{trace.error}</p>}
          {showPreparing && <p className="note overlay">Preparing run…</p>}
        </WithPseudocode>
      </div>
      <div className="panel" hidden={tab !== 'compare'}><DSUComparePanel state={compare} /></div>
      <div className="panel" hidden={tab !== 'input'}>
        <DSUInputPanel current={custom} onUse={(w, text) => { useWorkload(w, text); setTab('visualize'); }} />
      </div>
    </div>
  );

  return (
    <Layout
      headerActions={headerActions}
      sidebar={sidebar}
      main={main}
      inspector={
        <DSUInspector variant={variant} ops={ready ? trace.workload.ops : []} n={ready ? trace.workload.n : 0}
          opStarts={ready ? trace.opStarts : null} opResults={ready ? trace.opResults : null}
          cursor={player.cursor} total={player.total} state={frame?.state ?? null} counters={frame?.counters ?? null} event={frame?.event}
          summary={ready && done ? trace.summary : null} wallMs={ready ? trace.wallMs : null} onSeek={(k) => { player.pause(); player.seek(k + 1); }} />
      }
      controls={
        <Controls player={player} disabled={!ready || tab !== 'visualize'}>
          <DSUInputControls generatorId={generatorId} setGeneratorId={setGeneratorId} n={n} setN={setN} seed={seed} setSeed={setSeed}
            customCount={custom ? custom.workload.ops.length : null} elements={ready ? trace.workload.n : n} onAdd={addOps} />
        </Controls>
      }
    />
  );
}
