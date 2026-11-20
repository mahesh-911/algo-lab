import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { WithPseudocode } from '../Pseudocode';
import { formatOps } from '../../core/tree/ops';
import { getTreeStructure } from '../../core/tree/TreeRunner';
import type { Op } from '../../core/tree/types';
import { CUSTOM_ID, type TreeCustomInput, type TreeLabState, type TreeSettings, type TreeTab } from '../../persist/labState';
import { save, saveSoon } from '../../persist/store';
import { buildScene } from '../../viz/tree/scene';
import { TreeView } from '../../viz/tree/TreeView';
import type { TreeSource } from '../../viz/tree/treeTraceJob';
import { treeSourceKey, useTreeCompare, useTreeTrace } from '../../viz/tree/useTreeTrace';
import { usePlayer } from '../../viz/usePlayer';
import { Controls } from '../Controls';
import { Layout } from '../Layout';
import { useDelayed } from '../useDelayed';
import { ComparePanel } from './ComparePanel';
import { TreeInputControls } from './TreeInputControls';
import { TreeInputPanel } from './TreeInputPanel';
import { TreeInspector } from './TreeInspector';

interface Props {
  initial: TreeLabState;
  active: boolean;
  algorithmId: string;
  sidebar: ReactNode;
  headerActions: ReactNode;
}

export function TreeLab({ initial, active, algorithmId, sidebar, headerActions }: Props) {
  const s0 = initial.settings;
  const [generatorId, setGeneratorId] = useState(s0.generatorId);
  const [n, setN] = useState(s0.n);
  const [seed, setSeed] = useState(s0.seed);
  const [t, setT] = useState(s0.t);
  const [tab, setTab] = useState<TreeTab>(s0.tab);
  const [custom, setCustom] = useState<TreeCustomInput | null>(initial.custom);

  const algo = getTreeStructure(algorithmId);
  const effectiveT = algo.kind === 'btree' ? t : 2;
  const usingCustom = generatorId === CUSTOM_ID && custom !== null;
  const source: TreeSource = useMemo(
    () => (usingCustom ? { kind: 'custom', ops: custom.ops, version: custom.version } : { kind: 'generated', generatorId: generatorId === CUSTOM_ID ? 'random' : generatorId, n, seed }),
    [usingCustom, custom, generatorId, n, seed],
  );
  const trace = useTreeTrace(algorithmId, source, effectiveT);
  const compare = useTreeCompare(source, active && tab === 'compare');
  const ready = trace.status === 'ready';
  const runKey = `tree|${algorithmId}|${treeSourceKey(source)}|${effectiveT}`;

  // Where to start a new run: a saved position after reload, or the first newly added operation.
  const resume = useRef(initial.playback);
  const pendingOp = useRef<number | null>(null);
  const startAt = () => {
    if (!ready) return 0;
    if (pendingOp.current !== null) {
      const i = pendingOp.current;
      return i < trace.opStarts.length && trace.opStarts[i] >= 0 ? trace.opStarts[i] : 0;
    }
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

  // ---- persistence ----
  const settings: TreeSettings = { algorithmId, generatorId, n, seed, t, speed: player.speed, tab };
  const settingsJson = JSON.stringify(settings);
  useEffect(() => { saveSoon('tree-settings', settings, 300); }, [settingsJson]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ready) saveSoon('tree-playback', { runKey, cursor: player.cursor }, 1000); }, [ready, runKey, player.cursor]);

  const useOps = (ops: Op[], text: string) => {
    const c: TreeCustomInput = { version: Date.now(), ops, text };
    setCustom(c);
    void save('tree-custom', c);
    setGeneratorId(CUSTOM_ID);
  };
  const addOps = (added: Op[]) => {
    const base = ready ? trace.ops : [];
    const ops = [...base, ...added];
    pendingOp.current = base.length;
    useOps(ops, formatOps(ops));
    setTab('visualize');
  };

  const kind = algo.kind, showBalance = algo.id === 'avl';
  const build = useCallback((st: readonly Float64Array[], w: number, h: number) => buildScene(kind, st, w, h, showBalance), [kind, showBalance]);

  // Slow playback animates each step; fast playback jumps.
  const tweenMs = player.speed <= 20 ? Math.min(450, 800 / player.speed) : 0;

  const tabButton = (id: TreeTab, label: string) => (
    <button role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>
  );

  const main = (
    <div className="main">
      <div className="tabs" role="tablist">
        {tabButton('visualize', 'Visualize')}
        {tabButton('compare', 'Compare structures')}
        {tabButton('input', 'Custom operations')}
      </div>
      <div className="panel" hidden={tab !== 'visualize'}>
        <WithPseudocode code={algo.pseudocode} line={frame?.event?.line ?? -1}>
          <TreeView build={build} state={frame?.state ?? null} cursor={player.cursor} tweenMs={tweenMs} />
          {trace.status === 'error' && <p className="error overlay">{trace.error}</p>}
          {showPreparing && <p className="note overlay">Preparing run…</p>}
        </WithPseudocode>
      </div>
      <div className="panel" hidden={tab !== 'compare'}><ComparePanel state={compare} /></div>
      <div className="panel" hidden={tab !== 'input'}>
        <TreeInputPanel current={custom} currentOps={ready ? trace.ops : []} onUse={(ops, text) => { useOps(ops, text); setTab('visualize'); }} />
      </div>
    </div>
  );

  return (
    <Layout
      headerActions={headerActions}
      sidebar={sidebar}
      main={main}
      inspector={
        <TreeInspector algo={algo} t={effectiveT} ops={ready ? trace.ops : []} opStarts={ready ? trace.opStarts : null} opResults={ready ? trace.opResults : null}
          cursor={player.cursor} total={player.total} state={frame?.state ?? null} counters={frame?.counters ?? null} event={frame?.event}
          summary={ready && done ? trace.summary : null} wallMs={ready ? trace.wallMs : null} onSeek={(k) => { player.pause(); player.seek(k + 1); }} />
      }
      controls={
        <Controls player={player} disabled={!ready || tab !== 'visualize'}>
          <TreeInputControls isBTree={algo.kind === 'btree'} generatorId={generatorId} setGeneratorId={setGeneratorId}
            n={n} setN={setN} seed={seed} setSeed={setSeed} t={t} setT={setT}
            customCount={custom ? custom.ops.length : null} onAdd={addOps} />
        </Controls>
      }
    />
  );
}
