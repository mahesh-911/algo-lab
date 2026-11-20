import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { load, save } from '../persist/store';
import type { Pseudocode } from '../pseudocode/pseudo';

// ---- one shared "show pseudocode" preference for every lab, saved in the browser ----
let visible = true;
const listeners = new Set<() => void>();
const setVisible = (v: boolean) => { visible = v; listeners.forEach((l) => l()); void save('pseudocode-visible', v); };
void load<boolean>('pseudocode-visible').then((v) => { if (typeof v === 'boolean' && v !== visible) { visible = v; listeners.forEach((l) => l()); } }).catch(() => {});
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const usePseudocodeVisible = () => useSyncExternalStore(subscribe, () => visible, () => visible);

/** The listing, with the line the current step came from highlighted and kept in view. */
export function PseudocodePanel({ code, line, title = 'Pseudocode' }: { code: Pseudocode; line: number; title?: string }) {
  const listRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = listRef.current;
    const el = line >= 0 ? (list?.children[line] as HTMLElement | undefined) : undefined;
    if (!list || !el) return;
    // scroll only the panel, never the page
    const top = el.offsetTop - list.offsetTop, bottom = top + el.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top - 8;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight + 8;
  }, [line, code]);
  return (
    <aside className="pseudo" aria-label={title}>
      <div className="pseudo-head">
        <span>{title}</span>
        <button className="link-btn" onClick={() => setVisible(false)} aria-label="Hide pseudocode">Hide</button>
      </div>
      <ol className="pseudo-lines" ref={listRef}>
        {code.lines.map((text, i) => {
          const indent = text.match(/^ */)![0].length / 2;
          const [stmt, comment] = splitComment(text.trim());
          return (
            <li key={i} className={i === line ? 'cur' : code.stepped[i] ? '' : 'ctx'} aria-current={i === line ? 'step' : undefined}
              style={{ paddingLeft: `${2.6 + indent * 1.2}em` }}>
              <span className="pseudo-no" aria-hidden="true">{i + 1}</span>
              <span>{stmt}{comment && <span className="pseudo-comment">{stmt ? '  ' : ''}{comment}</span>}</span>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

const splitComment = (s: string): [string, string] => {
  const at = s.indexOf('//');
  return at < 0 ? [s, ''] : [s.slice(0, at).trimEnd(), s.slice(at)];
};

/** Puts the pseudocode beside a lab's visualization (or a small button to bring it back). */
export function WithPseudocode({ code, line, children }: { code: Pseudocode | null; line: number; children: ReactNode }) {
  const show = usePseudocodeVisible();
  return (
    <div className="with-pseudo">
      <div className="with-pseudo-main">{children}</div>
      {code && show && <PseudocodePanel code={code} line={line} />}
      {code && !show && <button className="pseudo-show" onClick={() => setVisible(true)}>Show pseudocode</button>}
    </div>
  );
}
