import type { AnyDPAlgorithm } from '../../algorithms/dpTypes';
import { randomSeed } from '../../core/generators';
import { generatorsFor, getDPGenerator, SIZE_INFO } from '../../core/dp/generators';
import { CUSTOM_ID, type DPCustomInput } from '../../persist/labState';

interface Props {
  algo: AnyDPAlgorithm;
  generatorId: string; setGeneratorId: (id: string) => void;
  size: number; setSize: (n: number) => void;
  seed: number; setSeed: (s: number) => void;
  custom: DPCustomInput | undefined;
}

export function DPInputControls({ algo, generatorId, setGeneratorId, size, setSize, seed, setSeed, custom }: Props) {
  const isCustom = generatorId === CUSTOM_ID && custom !== undefined;
  const info = SIZE_INFO[algo.kind];
  const seeded = !isCustom && getDPGenerator(generatorId === CUSTOM_ID ? generatorsFor(algo.kind)[0].id : generatorId).seeded;
  return (
    <>
      <label>Input{' '}
        <select value={isCustom ? CUSTOM_ID : generatorId} onChange={(e) => setGeneratorId(e.target.value)}>
          {generatorsFor(algo.kind).map((g) => <option key={g.id} value={g.id}>{algo.kind === 'fib' ? 'Choose n' : g.name}</option>)}
          {custom && <option value={CUSTOM_ID}>Custom</option>}
        </select>
      </label>
      <label>{info.label}{' '}
        <input type="number" min={info.min} max={algo.maxSize} value={Math.min(size, algo.maxSize)} disabled={isCustom}
          onChange={(e) => setSize(Math.max(info.min, Math.min(algo.maxSize, Math.floor(Number(e.target.value) || 0))))} />
      </label>
      <label>Seed{' '}
        <input type="number" value={seed} disabled={!seeded} onChange={(e) => setSeed(Math.floor(Number(e.target.value) || 0))} />
      </label>
      <button onClick={() => setSeed(randomSeed())} disabled={!seeded}>New seed</button>
      <span className="note">max {algo.maxSize.toLocaleString()}</span>
    </>
  );
}
