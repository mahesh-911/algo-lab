import type { ReactNode } from 'react';
import { SPEEDS, type Player } from '../viz/usePlayer';

/** Playback row (shared by every lab) plus a lab-specific input row. */
export function Controls({ player: p, disabled, children }: { player: Player; disabled: boolean; children: ReactNode }) {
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
      <div className="row">{children}</div>
    </div>
  );
}
