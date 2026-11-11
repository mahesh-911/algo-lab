import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { ENTRIES, GROUPS, type AlgoEntry, type DSEntry, type Entry, type Group } from '../../reference/complexity';
import { matchesQuery } from '../../reference/search';
import { Cost } from './Cost';

interface Props {
  group: Group | 'all';
  setGroup: (g: Group | 'all') => void;
  query: string;
  setQuery: (q: string) => void;
  entryId: string | null;
  setEntryId: (id: string) => void;
  searchRef: RefObject<HTMLInputElement>;
}

export function CheatSheet({ group, setGroup, query, setQuery, entryId, setEntryId, searchRef }: Props) {
  const visible = useMemo(() => ENTRIES.filter((e) => (group === 'all' || e.group === group) && matchesQuery(e, query)), [group, query]);
  const bodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = entryId ? bodyRef.current?.querySelector(`[data-entry="${entryId}"]`) : null;
    if (row) (row as HTMLElement).scrollIntoView({ block: 'nearest' });
  }, [entryId]);

  const rowProps = (e: Entry) => ({
    'data-entry': e.id,
    className: e.id === entryId ? 'sel' : undefined,
    'aria-selected': e.id === entryId,
    tabIndex: 0,
    onClick: () => setEntryId(e.id),
    onKeyDown: (ev: React.KeyboardEvent) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setEntryId(e.id); } },
  });

  const dsTable = (rows: DSEntry[]) => (
    <table className="sheet">
      <thead><tr><th>Structure</th><th>Operations</th><th>Space</th></tr></thead>
      <tbody>
        {rows.map((e) => (
          <tr key={e.id} {...rowProps(e)}>
            <td className="name">{e.name}</td>
            <td>
              <ul className="ops">
                {e.ops.map((o) => (
                  <li key={o.op}>
                    <span className="op">{o.op}</span> <Cost value={o.cost} />
                    {o.amortized && <span className="tag">amortized</span>}
                    {o.worst && <> <span className="muted">worst</span> <Cost value={o.worst} /></>}
                  </li>
                ))}
              </ul>
            </td>
            <td><Cost value={e.space} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  const algoTable = (rows: AlgoEntry[], sorting: boolean) => (
    <table className="sheet">
      <thead>
        <tr>
          <th>Algorithm</th><th>Best</th><th>Average</th><th>Worst</th><th>Extra space</th>
          {sorting && <><th>Stable</th><th>In place</th></>}
        </tr>
      </thead>
      <tbody>
        {rows.map((e) => (
          <tr key={e.id} {...rowProps(e)}>
            <td className="name">{e.name}</td>
            <td><Cost value={e.best} /></td><td><Cost value={e.avg} /></td><td><Cost value={e.worst} /></td><td><Cost value={e.space} /></td>
            {sorting && <><td>{e.stable ? 'Yes' : 'No'}</td><td>{e.inPlace ? 'Yes' : 'No'}</td></>}
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <div className="sheet-view">
      <div className="sheet-toolbar">
        <input ref={searchRef} type="search" value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="Search, e.g. heap, stable, shortest path" aria-label="Search the cheat sheet" />
        <div className="chips" role="group" aria-label="Show group">
          {(['all', ...GROUPS] as const).map((g) => (
            <button key={g} className={group === g ? 'chip active' : 'chip'} aria-pressed={group === g} onClick={() => setGroup(g)}>
              {g === 'all' ? 'All' : g}
            </button>
          ))}
        </div>
      </div>
      <div className="sheet-body" ref={bodyRef}>
        {GROUPS.map((g) => {
          const rows = visible.filter((e) => e.group === g);
          if (!rows.length) return null;
          return (
            <section key={g}>
              <h3>{g}</h3>
              {g === 'Data structures' ? dsTable(rows as DSEntry[]) : algoTable(rows as AlgoEntry[], g === 'Sorting')}
            </section>
          );
        })}
        {!visible.length && <p className="note">Nothing matches “{query}”. Try a shorter word, or pick All.</p>}
      </div>
    </div>
  );
}
