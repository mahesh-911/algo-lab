import { useState } from 'react';
import { randomSeed } from '../../core/generators';
import { OPS_GENERATORS, parseOps } from '../../core/tree/ops';
import { MAX_TREE_OPS, type Op } from '../../core/tree/types';
import { CUSTOM_ID, TREE_T_OPTIONS } from '../../persist/labState';

interface Props {
  isBTree: boolean;
  generatorId: string; setGeneratorId: (id: string) => void;
  n: number; setN: (n: number) => void;
  seed: number; setSeed: (s: number) => void;
  t: number; setT: (t: number) => void;
  customCount: number | null;
  onAdd: (ops: Op[]) => void;
}

export function TreeInputControls(p: Props) {
  const isCustom = p.generatorId === CUSTOM_ID && p.customCount !== null;
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const add = () => {
    const r = parseOps(draft);
    if (!r.ok) { setError(r.error); return; }
    setError(null); setDraft('');
    p.onAdd(r.ops);
  };
  return (
    <>
      <label>Workload{' '}
        <select value={isCustom ? CUSTOM_ID : p.generatorId} onChange={(e) => p.setGeneratorId(e.target.value)}>
          {OPS_GENERATORS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          {p.customCount !== null && <option value={CUSTOM_ID}>Custom ({p.customCount} operations)</option>}
        </select>
      </label>
      <label>Keys{' '}
        <input type="number" min={1} max={MAX_TREE_OPS / 2} value={p.n} disabled={isCustom}
          onChange={(e) => p.setN(Math.max(1, Math.min(MAX_TREE_OPS / 2, Math.floor(Number(e.target.value) || 1))))} />
      </label>
      <label>Seed{' '}
        <input type="number" value={p.seed} disabled={isCustom} onChange={(e) => p.setSeed(Math.floor(Number(e.target.value) || 0))} />
      </label>
      <button onClick={() => p.setSeed(randomSeed())} disabled={isCustom}>New seed</button>
      {p.isBTree && (
        <label>Node size{' '}
          <select value={p.t} onChange={(e) => p.setT(Number(e.target.value))}>
            {TREE_T_OPTIONS.map((t) => <option key={t} value={t}>{2 * t - 1} keys</option>)}
          </select>
        </label>
      )}
      <form className="add-op" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input value={draft} onChange={(e) => { setDraft(e.target.value); setError(null); }} placeholder="insert 42, delete 7, search 5"
          aria-label="Operations to add" aria-invalid={error !== null} />
        <button type="submit" disabled={!draft.trim()}>Add and play</button>
      </form>
      {error && <span className="error">{error}</span>}
    </>
  );
}
