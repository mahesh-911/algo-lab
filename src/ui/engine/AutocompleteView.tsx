import { useCallback, useMemo } from 'react';
import type { Trie } from '../../searchEngine/trie';
import { TreeView } from '../../viz/tree/TreeView';
import { int, QueryBox } from './common';
import { buildTrieScene, visibleTrie } from './trieScene';

const NO_STATE: Float64Array[] = [];
export const COMPLETIONS = 5;

export function AutocompleteView({ trie, prefix, setPrefix }: { trie: Trie; prefix: string; setPrefix: (p: string) => void }) {
  const p = prefix.toLowerCase().replace(/[^a-z0-9]/g, '');
  const done = useMemo(() => trie.complete(p, COMPLETIONS), [trie, p]);
  const build = useCallback((_s: readonly Float64Array[], w: number, h: number) => buildTrieScene(trie, p, done.results, w, h), [trie, p, done]);
  const { hidden } = useMemo(() => visibleTrie(trie, p), [trie, p]);
  return (
    <div className="engine-trie">
      <div className="row">
        <QueryBox value={prefix} onChange={(v) => setPrefix(v.slice(0, 40))} label="Prefix" placeholder="Type the start of a word, e.g. se" />
        <span className="completions">
          {done.node < 0 ? <span className="note">No indexed word starts with “{p}”.</span>
            : done.results.map((r) => <button key={r.word} className="chip" onClick={() => setPrefix(r.word)}><strong>{p}</strong>{r.word.slice(p.length)} <span className="muted">{int(r.count)}×</span></button>)}
        </span>
      </div>
      <div className="trie-canvas">
        <TreeView build={build} state={NO_STATE} cursor={p.length} tweenMs={220} label="The trie: the typed prefix is a path from the root; every word below it is a completion" />
      </div>
      {hidden > 0 && <p className="note">{int(hidden)} more nodes below aren’t drawn. Type another letter to zoom in.</p>}
    </div>
  );
}
