import { CATEGORIES, listSorts } from '../core/registry';

export function Sidebar({ algorithmId, onSelect }: { algorithmId: string; onSelect: (id: string) => void }) {
  return (
    <div>
      {CATEGORIES.map((c) => (
        <section key={c.id} className="cat">
          <h3 className={c.enabled ? '' : 'muted'}>{c.label}{!c.enabled && <small> (later)</small>}</h3>
          {c.id === 'sorting' && (
            <ul>
              {listSorts().map((a) => (
                <li key={a.id}>
                  <button className={a.id === algorithmId ? 'link active' : 'link'} onClick={() => onSelect(a.id)}>
                    {a.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
