import { GENERATORS, randomSeed } from '../core/generators';
import { CUSTOM_ID } from '../persist/labState';

export const MAX_VIZ_N = 20_000;

interface Props {
  generatorId: string; setGeneratorId: (id: string) => void;
  n: number; setN: (n: number) => void;
  seed: number; setSeed: (s: number) => void;
  customN: number | null;
}

export function SortInputControls({ generatorId, setGeneratorId, n, setN, seed, setSeed, customN }: Props) {
  const isCustom = generatorId === CUSTOM_ID && customN !== null;
  return (
    <>
      <label>Input{' '}
        <select value={generatorId} onChange={(e) => setGeneratorId(e.target.value)}>
          {GENERATORS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          {customN !== null && <option value={CUSTOM_ID}>Custom ({customN.toLocaleString()} numbers)</option>}
        </select>
      </label>
      <label>N{' '}
        <input type="number" min={0} max={MAX_VIZ_N} value={isCustom ? customN : n} disabled={isCustom}
          onChange={(e) => setN(Math.max(0, Math.min(MAX_VIZ_N, Math.floor(Number(e.target.value) || 0))))} />
      </label>
      <label>Seed{' '}
        <input type="number" value={seed} disabled={isCustom} onChange={(e) => setSeed(Math.floor(Number(e.target.value) || 0))} />
      </label>
      <button onClick={() => setSeed(randomSeed())} disabled={isCustom}>New seed</button>
    </>
  );
}
