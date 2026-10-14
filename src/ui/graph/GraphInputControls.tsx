import { randomSeed } from '../../core/generators';
import { GRAPH_GENERATORS, maxNodesFor } from '../../core/graph/generators';
import type { Graph } from '../../core/graph/types';
import { CUSTOM_ID } from '../../persist/labState';

interface Props {
  generatorId: string; setGeneratorId: (id: string) => void;
  n: number; setN: (n: number) => void;
  seed: number; setSeed: (s: number) => void;
  start: number; setStart: (s: number) => void;
  usesStart: boolean;
  graph: Graph | null;
  custom: { nodes: number; edges: number } | null;
}

export function GraphInputControls(p: Props) {
  const isCustom = p.generatorId === CUSTOM_ID && p.custom !== null;
  const max = isCustom ? 1 : maxNodesFor(p.generatorId);
  const labels = p.graph?.labels ?? [];
  return (
    <>
      <label>Graph{' '}
        <select value={p.generatorId} onChange={(e) => p.setGeneratorId(e.target.value)}>
          {GRAPH_GENERATORS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          {p.custom && <option value={CUSTOM_ID}>Custom ({p.custom.nodes} nodes, {p.custom.edges} edges)</option>}
        </select>
      </label>
      <label>Nodes{' '}
        <input type="number" min={1} max={max} value={isCustom ? p.custom!.nodes : p.n} disabled={isCustom}
          onChange={(e) => p.setN(Math.max(1, Math.min(max, Math.floor(Number(e.target.value) || 1))))} />
      </label>
      <label>Seed{' '}
        <input type="number" value={p.seed} disabled={isCustom} onChange={(e) => p.setSeed(Math.floor(Number(e.target.value) || 0))} />
      </label>
      <button onClick={() => p.setSeed(randomSeed())} disabled={isCustom}>New seed</button>
      <label title={p.usesStart ? undefined : 'This algorithm does not use a start node'}>Start{' '}
        <select value={Math.min(p.start, Math.max(0, labels.length - 1))} disabled={!p.usesStart || labels.length === 0}
          onChange={(e) => p.setStart(Number(e.target.value))}>
          {labels.map((l, i) => <option key={i} value={i}>{l}</option>)}
        </select>
      </label>
    </>
  );
}
