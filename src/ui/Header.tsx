import { useEffect, useRef } from 'react';
import { PLAYBACK_SHORTCUTS, isTypingTarget } from './Controls';

export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
      <rect x="2" y="2" width="28" height="28" rx="7" className="logo-bg" />
      <rect x="8" y="17" width="4" height="8" rx="1" className="logo-bar" />
      <rect x="14" y="11" width="4" height="14" rx="1" className="logo-bar hi" />
      <rect x="20" y="7" width="4" height="18" rx="1" className="logo-bar" />
    </svg>
  );
}

const OTHER_SHORTCUTS: [string, string][] = [
  ['/', 'Search the cheat sheet'],
  ['1 – 4, Enter', 'Answer and continue in the quiz'],
  ['?', 'Show these shortcuts'],
];

/** The keyboard shortcut list, opened with "?" or the header button. */
export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const row = ([k, what]: [string, string]) => (
    <tr key={k}><td>{k.split('  ').map((part) => <kbd key={part}>{part}</kbd>)}</td><td>{what}</td></tr>
  );
  return (
    <dialog ref={ref} className="dialog" onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-labelledby="shortcuts-title">
      <h2 id="shortcuts-title">Keyboard shortcuts</h2>
      <h3>Playback (every lab)</h3>
      <table className="shortcut-table"><tbody>{PLAYBACK_SHORTCUTS.map(row)}</tbody></table>
      <h3>Elsewhere</h3>
      <table className="shortcut-table"><tbody>{OTHER_SHORTCUTS.map(row)}</tbody></table>
      <p className="note">Shortcuts are off while you type in a field.</p>
      <div className="row"><button className="primary" onClick={onClose} autoFocus>Close</button></div>
    </dialog>
  );
}

/** "?" opens the shortcut list from anywhere. */
export function useHelpKey(open: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey && !isTypingTarget(e.target)) { e.preventDefault(); open(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
}
