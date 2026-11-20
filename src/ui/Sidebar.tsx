import { listDPAlgorithms } from '../core/dp/DPRunner';
import { listGraphAlgorithms } from '../core/graph/GraphRunner';
import { CATEGORIES, listSorts } from '../core/registry';
import { listTreeStructures } from '../core/tree/TreeRunner';
import { listDSUVariants } from '../core/dsu/DSURunner';
import { listSearchAlgorithms } from '../core/search/SearchRunner';
import { listDCAlgorithms } from '../core/dc/DCRunner';
import { ENGINE_VIEWS, REFERENCE_VIEWS, type Category } from '../persist/labState';

interface Props {
  category: Category;
  selected: Record<Category, string>;
  onSelect: (category: Category, id: string) => void;
}

const lists: Record<Category, () => { id: string; name: string }[]> = { sorting: listSorts, graph: listGraphAlgorithms, dp: listDPAlgorithms, trees: listTreeStructures, dsu: listDSUVariants, dc: listDCAlgorithms, search: listSearchAlgorithms, engine: () => ENGINE_VIEWS, reference: () => REFERENCE_VIEWS };

export function Sidebar({ category, selected, onSelect }: Props) {
  return (
    <div>
      {CATEGORIES.map((c) => {
        const list = c.id in lists ? lists[c.id as Category]() : null;
        return (
          <section key={c.id} className="cat">
            <h3 className={c.enabled ? '' : 'muted'}>{c.label}{!c.enabled && <small> (later)</small>}</h3>
            {list && (
              <ul>
                {list.map((a) => {
                  const active = category === c.id && selected[c.id as Category] === a.id;
                  return (
                    <li key={a.id}>
                      <button className={active ? 'link active' : 'link'} aria-current={active ? 'true' : undefined}
                        onClick={() => onSelect(c.id as Category, a.id)}>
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
