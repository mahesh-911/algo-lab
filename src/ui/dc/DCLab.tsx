import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { generateMatrices, generateNumbers, generatePoints } from '../../core/dc/inputs';
import { getDCAlgorithm } from '../../core/dc/DCRunner';
import { CSTATE, META, M_CURRENT, type DCInput } from '../../core/dc/types';
import { CUSTOM_ID, type DCCustom, type DCLabState, type DCSettings, type DCTab } from '../../persist/labState';
import { save, saveSoon } from '../../persist/store';
import { CanvasView } from '../../viz/CanvasView';
import { matrixRenderer, pointsRenderer, type MatrixFrame, type PointsFrame } from '../../viz/dc/DCRenderers';
import { layoutTree, recursionRenderer, type RecursionFrame } from '../../viz/dc/RecursionTree';
import { useDCBench, useDCTrace } from '../../viz/dc/useDC';
import { useCanvasTheme } from '../../viz/useCanvasTheme';
import { usePlayer } from '../../viz/usePlayer';
import { Controls } from '../Controls';
import { Layout } from '../Layout';
import { WithPseudocode } from '../Pseudocode';
import { useDelayed } from '../useDelayed';
import { DCBenchPanel } from './DCBenchPanel';
import { DCInputControls } from './DCInputControls';
import { DCInputPanel } from './DCInputPanel';
import { DCInspector } from './DCInspector';

interface Props { initial: DCLabState; active: boolean; algorithmId: string; sidebar: ReactNode; headerActions: ReactNode }

export function DCLab({ initial, active, algorithmId, sidebar, headerActions }: Props) {
  const [s, setS] = useState<DCSettings>(initial.settings);
  const set = (patch: Partial<DCSettings>) => setS((prev) => ({ ...prev, ...patch }));
  const [custom, setCustom] = useState<DCCustom>(initial.custom);
  const theme = useCanvasTheme();
  const algo = getDCAlgorithm(algorithmId);
  const kind = algo.kind;

  const { input, key } = useMemo((): { input: DCInput; key: string } => {
    if (kind === 'numbers') {
      if (s.numGen === CUSTOM_ID && custom.numbers) return { input: { kind, x: custom.numbers.x, y: custom.numbers.y }, key: `n|custom|${custom.numbers.version}` };
      const g = s.numGen === CUSTOM_ID ? 'random' : s.numGen;
      return { input: generateNumbers(g, s.digits, s.numSeed), key: `n|${g}|${s.digits}|${s.numSeed}` };
    }
    if (kind === 'matrices') return { input: generateMatrices(s.matGen, s.matN, s.leaf, s.matSeed), key: `m|${s.matGen}|${s.matN}|${s.leaf}|${s.matSeed}` };
    if (s.ptGen === CUSTOM_ID && custom.points) return { input: { kind, xs: custom.points.xs, ys: custom.points.ys }, key: `p|custom|${custom.points.version}` };
    const g = s.ptGen === CUSTOM_ID ? 'uniform' : s.ptGen;
    return { input: generatePoints(g, s.ptN, s.ptSeed), key: `p|${g}|${s.ptN}|${s.ptSeed}` };
  }, [kind, s.numGen, s.digits, s.numSeed, s.matGen, s.matN, s.leaf, s.matSeed, s.ptGen, s.ptN, s.ptSeed, custom]);

  const trace = useDCTrace(algorithmId, input, key);
  const bench = useDCBench();
  const ready = trace.status === 'ready';
  const runKey = `dc|${algorithmId}|${key}`;
  const resume = useRef(initial.playback);
  const startAt = () => {
    const r = resume.current;
    if (!ready || !r) return 0;
    resume.current = null;
    return r.runKey === runKey ? r.cursor : 0;
  };
  const player = usePlayer(ready ? trace.timeline.length : 0, trace, s.speed, startAt);
  const frame = ready ? trace.timeline.frameAt(player.cursor) : null;
  const showPreparing = useDelayed(trace.status === 'loading', 200);
  const { pause } = player;
  useEffect(() => { if (!active) pause(); }, [active, pause]);

  const json = JSON.stringify({ ...s, algorithmId, speed: player.speed });
  useEffect(() => { saveSoon('dc-settings', JSON.parse(json), 300); }, [json]);
  useEffect(() => { if (ready) saveSoon('dc-playback', { runKey, cursor: player.cursor }, 1000); }, [ready, runKey, player.cursor]);
  const updateCustom = (c: DCCustom) => { setCustom(c); void save('dc-custom', c); };

  const calls = ready ? trace.calls : [];
  const layout = useMemo(() => layoutTree(calls), [calls]);
  const st = frame?.state ?? null;
  const treeFrame: RecursionFrame = {
    nodes: calls, layout, theme, current: st ? st[META][M_CURRENT] : -1,
    status: (i) => (st ? st[CSTATE][i] : 0),
  };
  const hasPicture = kind !== 'numbers';
  const view = hasPicture ? s.view : 'tree';
  const tab = s.tab === 'input' && kind === 'matrices' ? 'visualize' : s.tab;
  const tabButton = (id: DCTab, label: string) => (
    <button role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => set({ tab: id })}>{label}</button>
  );

  const main = (
    <div className="main">
      <div className="tabs" role="tablist">
        {tabButton('visualize', 'Visualize')}
        {tabButton('bench', 'Benchmark')}
        {kind !== 'matrices' && tabButton('input', kind === 'numbers' ? 'Custom numbers' : 'Custom points')}
        {hasPicture && tab === 'visualize' && (
          <span className="view-toggle" role="group" aria-label="View">
            <button className={view === 'picture' ? 'chip active' : 'chip'} aria-pressed={view === 'picture'} onClick={() => set({ view: 'picture' })}>{kind === 'points' ? 'Points' : 'Matrices'}</button>
            <button className={view === 'tree' ? 'chip active' : 'chip'} aria-pressed={view === 'tree'} onClick={() => set({ view: 'tree' })}>Recursion tree</button>
          </span>
        )}
      </div>
      <div className="panel" hidden={tab !== 'visualize'}>
        <WithPseudocode code={algo.pseudocode} line={frame?.event?.line ?? -1}>
          {view === 'tree'
            ? <CanvasView<RecursionFrame> renderer={recursionRenderer} frame={treeFrame} label="Recursion tree: one box per call" />
            : input.kind === 'points'
              ? <CanvasView<PointsFrame> renderer={pointsRenderer} frame={{ input, state: st, theme }} label="The points, the dividing line and the strip" />
              : <CanvasView<MatrixFrame> renderer={matrixRenderer} frame={{ calls, state: st, theme }} label="The current call's matrices" />}
          {trace.status === 'error' && <p className="error overlay">{trace.error}</p>}
          {showPreparing && <p className="note overlay">Preparing run…</p>}
        </WithPseudocode>
      </div>
      <div className="panel" hidden={tab !== 'bench'}>
        <DCBenchPanel kind={kind} state={bench.byKind[kind]} onRun={() => bench.run(kind)} />
      </div>
      <div className="panel" hidden={tab !== 'input'}>
        <DCInputPanel kind={kind} custom={custom}
          onNumbers={(x, y) => { updateCustom({ ...custom, numbers: { version: Date.now(), x, y } }); set({ numGen: CUSTOM_ID, tab: 'visualize' }); }}
          onPoints={(xs, ys, text) => { updateCustom({ ...custom, points: { version: Date.now(), xs, ys, text } }); set({ ptGen: CUSTOM_ID, tab: 'visualize' }); }} />
      </div>
    </div>
  );

  return (
    <Layout headerActions={headerActions} sidebar={sidebar} main={main}
      inspector={<DCInspector algo={algo} input={ready ? trace.input : null} calls={calls} cursor={player.cursor} total={player.total}
        state={st} event={frame?.event} result={ready ? trace.result : null} wallMs={ready ? trace.wallMs : null} />}
      controls={
        <Controls player={player} disabled={!ready || tab !== 'visualize'}>
          <DCInputControls kind={kind} s={s} set={set}
            customLabel={kind === 'numbers' ? (custom.numbers ? `Custom (${custom.numbers.x.length} × ${custom.numbers.y.length} digits)` : null) : kind === 'points' ? (custom.points ? `Custom (${custom.points.xs.length} points)` : null) : null} />
        </Controls>
      } />
  );
}
