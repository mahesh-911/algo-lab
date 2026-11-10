import { useState } from 'react';
import { randomSeed } from '../../core/generators';
import { DSU_GENERATORS, parseDSU } from '../../core/dsu/ops';
import { MAX_DSU_ELEMENTS, type DSUOp } from '../../core/dsu/types';
import { CUSTOM_ID } from '../../persist/labState';

interface Props {
  generatorId: string; setGeneratorId: (id: string) => void;
  n: number; setN: (n: number) => void;
  seed: number; setSeed: (s: number) => void;
  customCount: number | null;
  elements: number;
  onAdd: (ops: DSUOp[]) => void;
}

export function DSUInputControls(p: Props) {
  const isCustom = p.generatorId === CUSTOM_ID && p.customCount !== null;
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const add = () => {
    const r = parseDSU(draft, p.elements);
    if (!r.ok) { setError(r.error); return; }
    if (r.workload.n > p.elements) { setError(`This workload has elements 0 to ${p.elements - 1}.`); return; }
    setError(null); setDraft('');
    p.onAdd(r.workload.ops);
  };
  return (
    <>
      <label>Workload{' '}
        <select value={isCustom ? CUSTOM_ID : p.generatorId} onChange={(e) => p.setGeneratorId(e.target.value)}>
          {DSU_GENERATORS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          {p.customCount !== null && <option value={CUSTOM_ID}>Custom ({p.customCount} operations)</option>}
        </select>
      </label>
      <label>Elements{' '}
        <input type="number" min={2} max={MAX_DSU_ELEMENTS} value={p.n} disabled={isCustom}
          onChange={(e) => p.setN(Math.max(2, Math.min(MAX_DSU_ELEMENTS, Math.floor(Number(e.target.value) || 2))))} />
      </label>
      <label>Seed{' '}
        <input type="number" value={p.seed} disabled={isCustom} onChange={(e) => p.setSeed(Math.floor(Number(e.target.value) || 0))} />
      </label>
      <button onClick={() => p.setSeed(randomSeed())} disabled={isCustom}>New seed</button>
      <form className="add-op" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input value={draft} onChange={(e) => { setDraft(e.target.value); setError(null); }} placeholder="union 3 5, find 3, connected 1 5"
          aria-label="Operations to add" aria-invalid={error !== null} />
        <button type="submit" disabled={!draft.trim()}>Add and play</button>
      </form>
      {error && <span className="error">{error}</span>}
    </>
  );
}
