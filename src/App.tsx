import { useCallback, useEffect, useState } from 'react';
import type { Category, EngineView, LabState, ReferenceView } from './persist/labState';
import { clearAll, flushPending, save } from './persist/store';
import { DPLab } from './ui/dp/DPLab';
import { GraphLab } from './ui/graph/GraphLab';
import { Sidebar } from './ui/Sidebar';
import { SortingLab } from './ui/SortingLab';
import { TreeLab } from './ui/tree/TreeLab';
import { DSULab } from './ui/dsu/DSULab';
import { EngineLab } from './ui/engine/EngineLab';
import { DCLab } from './ui/dc/DCLab';
import { SearchLab } from './ui/search/SearchLab';
import { ReferenceLab } from './ui/reference/ReferenceLab';
import { buildShareLink } from './persist/share';
import { ShortcutsDialog, useHelpKey } from './ui/Header';
import { toast, Toaster } from './ui/Toast';

/**
 * Shell: one lab per category. All stay mounted (hidden when inactive) so switching
 * categories keeps each lab's run, playback position and running benchmarks.
 */
export default function App({ initial }: { initial: LabState }) {
  const [category, setCategory] = useState<Category>(initial.category);
  const [selected, setSelected] = useState<Record<Category, string>>({
    sorting: initial.settings.algorithmId,
    graph: initial.graph.settings.algorithmId,
    dp: initial.dp.settings.algorithmId,
    trees: initial.trees.settings.algorithmId,
    dsu: initial.dsu.settings.algorithmId,
    dc: initial.dc.settings.algorithmId,
    search: initial.search.settings.algorithmId,
    engine: initial.engine.settings.view,
    reference: initial.reference.settings.view,
  });

  useEffect(() => { void save('lab', { category }); }, [category]);

  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const openHelp = useCallback(() => setHelpOpen(true), []);
  useHelpKey(openHelp);
  useEffect(() => { document.body.classList.toggle('menu-open', menuOpen); }, [menuOpen]);

  const onSelect = (c: Category, id: string) => { setCategory(c); setSelected((s) => ({ ...s, [c]: id })); setMenuOpen(false); };

  const share = async () => {
    try {
      const { url, customDropped } = await buildShareLink(category);
      try {
        await navigator.clipboard.writeText(url);
        toast(customDropped ? 'Link copied. Your custom input was too big for a link, so it opens with a generated one.' : 'Link copied: it opens this lab at this step.');
      } catch {
        window.prompt('Copy this link:', url);
      }
    } catch {
      toast('Could not make a link in this browser.');
    }
  };

  const resetLab = async () => {
    if (!window.confirm('Clear your saved custom inputs, settings and benchmark results?')) return;
    flushPending();
    await clearAll();
    window.location.reload();
  };

  const sidebar = <Sidebar category={category} selected={selected} onSelect={onSelect} />;
  const headerActions = (
    <>
      <button className="menu-toggle" aria-expanded={menuOpen} onClick={() => setMenuOpen((m) => !m)}>{menuOpen ? '✕ Close' : '☰ Algorithms'}</button>
      <span className="header-actions">
        <button onClick={() => void share()} title="Copy a link to this lab, its input and the current step">🔗 Share link</button>
        <button onClick={openHelp} title="Keyboard shortcuts (?)">⌨ Shortcuts</button>
        <span className="note saved-note">{initial.persistent ? 'Saved in this browser' : 'Not saved: browser storage is off'}</span>
        {initial.persistent && <button className="quiet" onClick={() => void resetLab()}>Clear saved data</button>}
      </span>
    </>
  );

  return (
    <>
      <ShortcutsDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
      <Toaster />
      <div hidden={category !== 'sorting'}>
        <SortingLab initial={initial} active={category === 'sorting'} algorithmId={selected.sorting} sidebar={sidebar} headerActions={headerActions} />
      </div>
      <div hidden={category !== 'graph'}>
        <GraphLab initial={initial.graph} active={category === 'graph'} algorithmId={selected.graph} sidebar={sidebar} headerActions={headerActions} />
      </div>
      <div hidden={category !== 'dp'}>
        <DPLab initial={initial.dp} active={category === 'dp'} algorithmId={selected.dp} sidebar={sidebar} headerActions={headerActions} />
      </div>
      <div hidden={category !== 'trees'}>
        <TreeLab initial={initial.trees} active={category === 'trees'} algorithmId={selected.trees} sidebar={sidebar} headerActions={headerActions} />
      </div>
      <div hidden={category !== 'dsu'}>
        <DSULab initial={initial.dsu} active={category === 'dsu'} algorithmId={selected.dsu} sidebar={sidebar} headerActions={headerActions} />
      </div>
      <div hidden={category !== 'dc'}>
        <DCLab initial={initial.dc} active={category === 'dc'} algorithmId={selected.dc} sidebar={sidebar} headerActions={headerActions} />
      </div>
      <div hidden={category !== 'search'}>
        <SearchLab initial={initial.search} active={category === 'search'} algorithmId={selected.search} sidebar={sidebar} headerActions={headerActions} />
      </div>
      <div hidden={category !== 'engine'}>
        <EngineLab initial={initial.engine} active={category === 'engine'} view={selected.engine as EngineView}
          sidebar={sidebar} headerActions={headerActions} onSelect={onSelect} />
      </div>
      <div hidden={category !== 'reference'}>
        <ReferenceLab initial={initial.reference} active={category === 'reference'} view={selected.reference as ReferenceView}
          sidebar={sidebar} headerActions={headerActions} onSelect={onSelect} />
      </div>
    </>
  );
}
