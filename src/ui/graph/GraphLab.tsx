import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { WithPseudocode } from '../Pseudocode';
import { getGraphAlgorithm } from '../../core/graph/GraphRunner';
import { CUSTOM_ID, type GraphCustomInput, type GraphLabState, type GraphSettings, type GraphTab } from '../../persist/labState';
import { save, saveSoon } from '../../persist/store';
import { GraphView } from '../../viz/graph/GraphView';
import type { GraphSource } from '../../viz/graph/graphTraceJob';
import { graphSourceKey, useGraphTrace } from '../../viz/graph/useGraphTrace';
import { usePlayer } from '../../viz/usePlayer';
import { Controls } from '../Controls';
import { Layout } from '../Layout';
import { useDelayed } from '../useDelayed';
import { GraphInputControls } from './GraphInputControls';
import { GraphInputPanel } from './GraphInputPanel';
import { GraphInspector } from './GraphInspector';

interface Props {
  initial: GraphLabState;
  active: boolean;
  algorithmId: string;
  sidebar: ReactNode;
  headerActions: ReactNode;
}

export function GraphLab({ initial, active, algorithmId, sidebar, headerActions }: Props) {
  const s0 = initial.settings;
  const [generatorId, setGeneratorId] = useState(s0.generatorId);
  const [n, setN] = useState(s0.n);
  const [seed, setSeed] = useState(s0.seed);
  const [start, setStart] = useState(s0.start);
  const [tab, setTab] = useState<GraphTab>(s0.tab);
  const [custom, setCustom] = useState<GraphCustomInput | null>(initial.custom);

  const algo = getGraphAlgorithm(algorithmId);
  const usingCustom = generatorId === CUSTOM_ID && custom !== null;
  const source: GraphSource = useMemo(
    () => (usingCustom
      ? { kind: 'custom', graph: custom.graph, version: custom.version }
      : { kind: 'generated', generatorId: generatorId === CUSTOM_ID ? 'sparse' : generatorId, n, seed }),
    [usingCustom, custom, generatorId, n, seed],
  );
  const effectiveStart = algo.usesStart ? start : 0;
  const trace = useGraphTrace(algorithmId, source, effectiveStart);
  const ready = trace.status === 'ready';
  const runKey = `graph|${algorithmId}|${graphSourceKey(source)}|${effectiveStart}`;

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

  // Keep the start node valid when the graph shrinks.
  const nodeCount = trace.graph?.labels.length ?? 0;
  useEffect(() => { if (nodeCount > 0 && start >= nodeCount) setStart(0); }, [nodeCount, start]);

  // ---- persistence ----
  const settings: GraphSettings = { algorithmId, generatorId, n, seed, start, speed: player.speed, tab };
  const settingsJson = JSON.stringify(settings);
  useEffect(() => { saveSoon('graph-settings', settings, 300); }, [settingsJson]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ready) saveSoon('graph-playback', { runKey, cursor: player.cursor }, 1000); }, [ready, runKey, player.cursor]);

  const useCustom = (input: Omit<GraphCustomInput, 'version'>) => {
    const c: GraphCustomInput = { ...input, version: Date.now() };
    setCustom(c);
    void save('graph-custom', c);
    setGeneratorId(CUSTOM_ID);
    setStart(0);
    setTab('visualize');
  };

  const tabButton = (id: GraphTab, label: string) => (
    <button role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>
  );

  const main = (
    <div className="main">
      <div className="tabs" role="tablist">
        {tabButton('visualize', 'Visualize')}
        {tabButton('input', 'Custom graph')}
      </div>
      <div className="panel" hidden={tab !== 'visualize'}>
        <WithPseudocode code={algo.pseudocode} line={frame?.event?.line ?? -1}>
          <GraphView frame={{ graph: trace.graph, state: frame?.state ?? null, event: frame?.event, start: algo.usesStart ? effectiveStart : -1 }} />
          {trace.status === 'error' && <p className="error overlay">{trace.error}</p>}
          {showPreparing && <p className="note overlay">Preparing run…</p>}
        </WithPseudocode>
      </div>
      <div className="panel" hidden={tab !== 'input'}>
        <GraphInputPanel current={custom} onUse={useCustom} />
      </div>
    </div>
  );

  return (
    <Layout
      headerActions={headerActions}
      sidebar={sidebar}
      main={main}
      inspector={
        <GraphInspector algo={algo} graph={trace.graph} cursor={player.cursor} total={player.total}
          counters={frame?.counters ?? null} state={frame?.state ?? null} event={frame?.event}
          summary={ready && done ? trace.summary : null} wallMs={ready ? trace.wallMs : null} />
      }
      controls={
        <Controls player={player} disabled={!ready || tab !== 'visualize'}>
          <GraphInputControls generatorId={generatorId} setGeneratorId={setGeneratorId} n={n} setN={setN}
            seed={seed} setSeed={setSeed} start={start} setStart={setStart} usesStart={algo.usesStart} graph={trace.graph}
            custom={custom ? { nodes: custom.graph.labels.length, edges: custom.graph.edges.length } : null} />
        </Controls>
      }
    />
  );
}
