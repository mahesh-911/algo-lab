import { useEffect, useRef, type ReactNode } from 'react';
import { SPEEDS, type Player } from '../viz/usePlayer';

/** Typing in a field, or a key with a modifier, is never a shortcut. */
export function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  return t.isContentEditable || t instanceof HTMLInputElement && !['button', 'checkbox', 'radio', 'range'].includes(t.type)
    || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement;
}

export const PLAYBACK_SHORTCUTS: [string, string][] = [
  ['Space', 'Run / pause'],
  ['→  ←', 'Step forward / back'],
  ['Shift + →  Shift + ←', '10 steps forward / back'],
  ['Home  End', 'Jump to the start / the end'],
  [']  [', 'Faster / slower'],
];

/** Playback row (shared by every lab) plus a lab-specific input row. Keyboard shortcuts act on the visible lab only. */
export function Controls({ player: p, disabled, children }: { player: Player; disabled: boolean; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const latest = useRef({ p, disabled });
  latest.current = { p, disabled };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { p: pl, disabled: off } = latest.current;
      if (off || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return;
      if (!root.current || root.current.offsetParent === null) return; // this lab is hidden
      if (document.querySelector('dialog[open]')) return;
      const by = e.shiftKey ? 10 : 1;
      switch (e.key) {
        case ' ': pl.playing ? pl.pause() : pl.play(); break;
        case 'ArrowRight': pl.step(by); break;
        case 'ArrowLeft': pl.step(-by); break;
        case 'Home': pl.reset(); break;
        case 'End': pl.pause(); pl.seek(pl.total); break;
        case ']': pl.setSpeed(SPEEDS[Math.min(SPEEDS.length - 1, SPEEDS.indexOf(pl.speed) + 1)] ?? pl.speed); break;
        case '[': pl.setSpeed(SPEEDS[Math.max(0, SPEEDS.indexOf(pl.speed) - 1)] ?? pl.speed); break;
        default: return;
      }
      e.preventDefault(); // Space would otherwise also click a focused button or scroll the page
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="controls" ref={root}>
      <div className="row">
        {p.playing
          ? <button onClick={p.pause} title="Pause (Space)">⏸ Pause</button>
          : <button onClick={p.play} disabled={disabled} title="Run (Space)">▶ Run</button>}
        <button onClick={() => p.step(-1)} disabled={disabled} title="Step back (←)">⏮ Back</button>
        <button onClick={() => p.step(1)} disabled={disabled} title="Step forward (→)">⏭ Step</button>
        <button onClick={p.reset} disabled={disabled} title="Back to the start (Home)">↻ Reset</button>
        <label title="Faster ] / slower [">Speed{' '}
          <select value={p.speed} onChange={(e) => p.setSpeed(Number(e.target.value))}>
            {SPEEDS.map((s) => <option key={s} value={s}>{s.toLocaleString()} steps/s</option>)}
          </select>
        </label>
        <input className="scrub" type="range" min={0} max={p.total} value={p.cursor}
          onChange={(e) => p.seek(Number(e.target.value))} disabled={disabled} aria-label="Seek" />
        <span className="step-count" aria-live="off">{p.cursor.toLocaleString()} / {p.total.toLocaleString()}</span>
      </div>
      <div className="row">{children}</div>
    </div>
  );
}
