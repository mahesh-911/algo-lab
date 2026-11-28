import { useEffect, useMemo, useRef, useState } from 'react';
import { listDPAlgorithms } from '../core/dp/DPRunner';
import { listGraphAlgorithms } from '../core/graph/GraphRunner';
import { CATEGORIES, listSorts } from '../core/registry';
import { listTreeStructures } from '../core/tree/TreeRunner';
import { listDSUVariants } from '../core/dsu/DSURunner';
import { listSearchAlgorithms } from '../core/search/SearchRunner';
import { listDCAlgorithms } from '../core/dc/DCRunner';
import { ENGINE_VIEWS, REFERENCE_VIEWS, type Category } from '../persist/labState';
import { load, save } from '../persist/store';

interface Props {
  category: Category;
  selected: Record<Category, string>;
  onSelect: (category: Category, id: string) => void;
}

const lists: Record<Category, () => { id: string; name: string }[]> = { sorting: listSorts, graph: listGraphAlgorithms, dp: listDPAlgorithms, trees: listTreeStructures, dsu: listDSUVariants, dc: listDCAlgorithms, search: listSearchAlgorithms, engine: () => ENGINE_VIEWS, reference: () => REFERENCE_VIEWS };

// Which sections are open is shared by every lab's sidebar and remembered between visits.
let openSet: Set<string> | null = null;
const subscribers = new Set<() => void>();
const setOpen = (next: Set<string>) => { openSet = next; subscribers.forEach((s) => s()); void save('sidebar-open', [...next]); };

const match = (text: string, q: string) => q.split(/\s+/).filter(Boolean).every((w) => text.toLowerCase().includes(w));

/**
 * Collapsible sections (the current lab's section is always open) and a filter that searches every
 * section at once. Filtering by a section's name lists all of it.
 */
export function Sidebar({ category, selected, onSelect }: Props) {
  const [, rerender] = useState(0);
  const [query, setQuery] = useState('');
  const filterRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const s = () => rerender((x) => x + 1);
    subscribers.add(s);
    if (openSet === null) {
      openSet = new Set([category]);
      void load<string[]>('sidebar-open').then((saved) => { if (Array.isArray(saved) && openSet) { setOpen(new Set([...saved, ...openSet])); } });
    }
    return () => { subscribers.delete(s); };
  }, [category]);
  const open = openSet ?? new Set([category]);
  const q = query.trim().toLowerCase();

  const sections = useMemo(() => CATEGORIES.map((c) => {
    const all = c.id in lists ? lists[c.id as Category]() : [];
    const items = !q || match(c.label, q) ? all : all.filter((a) => match(a.name, q));
    return { ...c, all, items };
  }), [q]);
  const firstHit = q ? sections.flatMap((s) => s.items.map((a) => [s.id, a.id] as const))[0] : undefined;

  return (
    <div className="sidebar">
      <input ref={filterRef} className="sidebar-filter" type="search" value={query} spellCheck={false}
        placeholder="Find an algorithm…" aria-label="Find an algorithm"
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && firstHit) { onSelect(firstHit[0] as Category, firstHit[1]); setQuery(''); }
          if (e.key === 'Escape') setQuery('');
        }} />
      {q && !firstHit && <p className="note">Nothing matches “{query}”.</p>}
      {sections.map((c) => {
        if (!c.enabled || (q && !c.items.length)) return null;
        const expanded = q ? true : open.has(c.id) || category === c.id;
        const toggle = () => { // the current section's button is disabled: it always stays open
          const next = new Set(open);
          if (next.has(c.id)) next.delete(c.id); else next.add(c.id);
          setOpen(next);
        };
        return (
          <section key={c.id} className={`cat${category === c.id ? ' current' : ''}`}>
            <h3>
              <button className="cat-toggle" aria-expanded={expanded} onClick={toggle} disabled={!!q || category === c.id}>
                <span className="chev" aria-hidden="true">{expanded ? '▾' : '▸'}</span>
                <span className="cat-name">{c.label}</span>
                {!expanded && <span className="cat-count">{c.all.length}</span>}
              </button>
            </h3>
            {expanded && (
              <ul>
                {c.items.map((a) => {
                  const active = category === c.id && selected[c.id as Category] === a.id;
                  return (
                    <li key={a.id}>
                      <button className={active ? 'link active' : 'link'} aria-current={active ? 'true' : undefined}
                        onClick={() => { onSelect(c.id as Category, a.id); setQuery(''); }}>
                        {a.name}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
