import { useMemo, useState } from 'react';
import { generateInput } from './core/generators';
import { getSort } from './core/registry';
import { numberOptions, timeSort, traceSort } from './core/Runner';
import { Timeline } from './core/Timeline';
import { BenchPanel } from './ui/BenchPanel';
import { Controls, CUSTOM_ID } from './ui/Controls';
import { CustomInputPanel } from './ui/CustomInputPanel';
import { Inspector } from './ui/Inspector';
import { Layout } from './ui/Layout';
import { Sidebar } from './ui/Sidebar';
import { ArrayView } from './viz/ArrayView';
import { usePlayer } from './viz/usePlayer';

type Run =
  | { ok: true; timeline: Timeline<number>; wallMs: number; sorted: boolean }
  | { ok: false; error: string };
type Tab = 'visualize' | 'input' | 'benchmark';

export default function App() {
  const [algorithmId, setAlgorithmId] = useState('quick');
  const [generatorId, setGeneratorId] = useState('random');
  const [n, setN] = useState(40);
  const [seed, setSeed] = useState(42);
  const [custom, setCustom] = useState<number[] | null>(null);
  const [tab, setTab] = useState<Tab>('visualize');

  const algo = getSort(algorithmId);
  const usingCustom = generatorId === CUSTOM_ID && custom !== null;

  const input = useMemo(
    () => (usingCustom ? custom : generateInput(generatorId, n, seed)),
    [usingCustom, custom, generatorId, n, seed],
  );

  const run: Run = useMemo(() => {
    try {
      const trace = traceSort(algo, input, numberOptions);
      const wallMs = timeSort(algo, input, numberOptions).timeMs;
      return { ok: true, timeline: new Timeline(trace.initial, trace.steps), wallMs, sorted: trace.sorted };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }, [algo, input]);

  const player = usePlayer(run.ok ? run.timeline.length : 0, run);
  const frame = run.ok ? run.timeline.frameAt(player.cursor) : null;
  const done = run.ok && player.cursor >= run.timeline.length;

  const useCustom = (values: number[]) => { setCustom(values); setGeneratorId(CUSTOM_ID); setTab('visualize'); };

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
      {/* Panels stay mounted so pasted text and benchmark results survive tab switches. */}
      <div className="panel" hidden={tab !== 'visualize'}>
        {run.ok && frame
          ? <ArrayView frame={{ values: frame.values, last: frame.last, done }} />
          : <p className="error">{run.ok ? '' : run.error}</p>}
      </div>
      <div className="panel" hidden={tab !== 'input'}><CustomInputPanel current={custom} onUse={useCustom} /></div>
      <div className="panel" hidden={tab !== 'benchmark'}><BenchPanel seed={seed} custom={custom} /></div>
    </div>
  );

  return (
    <Layout
      sidebar={<Sidebar algorithmId={algorithmId} onSelect={setAlgorithmId} />}
      main={main}
      inspector={
        <Inspector algo={algo} n={input.length} seed={usingCustom ? null : seed} cursor={player.cursor} total={player.total}
          metrics={frame?.metrics ?? null} last={frame?.last}
          wallMs={run.ok ? run.wallMs : null} sorted={run.ok && done ? run.sorted : null} />
      }
      controls={
        <Controls player={player} disabled={!run.ok || tab !== 'visualize'} customN={custom?.length ?? null}
          generatorId={generatorId} setGeneratorId={setGeneratorId} n={n} setN={setN} seed={seed} setSeed={setSeed} />
      }
    />
  );
}
