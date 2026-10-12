import { GENERATORS, randomSeed } from '../core/generators';
import { CUSTOM_ID } from '../persist/labState';
import { SPEEDS, type Player } from '../viz/usePlayer';

interface Props {
  player: Player;
  disabled: boolean;
  generatorId: string; setGeneratorId: (id: string) => void;
  n: number; setN: (n: number) => void;
  seed: number; setSeed: (s: number) => void;
  customN: number | null;
}


export const MAX_VIZ_N = 20_000;

export function Controls({ player, disabled, generatorId, setGeneratorId, n, setN, seed, setSeed, customN }: Props) {
  const p = player;
  const isCustom = generatorId === CUSTOM_ID && customN !== null;
  return (
    <div className="controls">
      <div className="row">
        {p.playing
          ? <button onClick={p.pause}>⏸ Pause</button>
          : <button onClick={p.play} disabled={disabled}>▶ Run</button>}
        <button onClick={() => p.step(-1)} disabled={disabled}>⏮ Back</button>
        <button onClick={() => p.step(1)} disabled={disabled}>⏭ Step</button>
        <button onClick={p.reset} disabled={disabled}>↻ Reset</button>
        <label>Speed{' '}
          <select value={p.speed} onChange={(e) => p.setSpeed(Number(e.target.value))}>
            {SPEEDS.map((s) => <option key={s} value={s}>{s.toLocaleString()} steps/s</option>)}
          </select>
        </label>
        <input className="scrub" type="range" min={0} max={p.total} value={p.cursor}
          onChange={(e) => p.seek(Number(e.target.value))} disabled={disabled} aria-label="Seek" />
      </div>
      <div className="row">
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
      </div>
    </div>
  );
}
