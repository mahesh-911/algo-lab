import { useEffect, useState } from 'react';
import { randomSeed } from '../../core/generators';
import { ARRAY_GENERATORS, TEXT_GENERATORS } from '../../core/search/inputs';
import { MAX_ARRAY, MAX_PATTERN, MAX_TEXT, type SearchKind } from '../../core/search/types';
import { CUSTOM_ID } from '../../persist/labState';

interface Props {
  kind: SearchKind;
  generatorId: string; setGeneratorId: (id: string) => void;
  n: number; setN: (n: number) => void;
  seed: number; setSeed: (s: number) => void;
  customLabel: string | null;
  target: number; setTarget: (t: number | null) => void; pickTarget: (present: boolean) => void;
  pattern: string; patternIsDefault: boolean; setPattern: (p: string | null) => void;
}

export function SearchInputControls(p: Props) {
  const isCustom = p.generatorId === CUSTOM_ID && p.customLabel !== null;
  const gens = p.kind === 'array' ? ARRAY_GENERATORS : TEXT_GENERATORS;
  const max = p.kind === 'array' ? MAX_ARRAY : MAX_TEXT;
  // Edit the pattern locally; apply on Enter or blur so the run doesn't restart on every keystroke.
  const [draft, setDraft] = useState(p.pattern);
  useEffect(() => setDraft(p.pattern), [p.pattern]);
  const applyPattern = () => { if (draft && draft !== p.pattern) p.setPattern(draft.slice(0, MAX_PATTERN)); else if (!draft) setDraft(p.pattern); };
  return (
    <>
      <label>{p.kind === 'array' ? 'Array' : 'Text'}{' '}
        <select value={isCustom ? CUSTOM_ID : p.generatorId} onChange={(e) => p.setGeneratorId(e.target.value)}>
          {gens.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          {p.customLabel !== null && <option value={CUSTOM_ID}>{p.customLabel}</option>}
        </select>
      </label>
      <label>{p.kind === 'array' ? 'Size' : 'Length'}{' '}
        <input type="number" min={1} max={max} value={p.n} disabled={isCustom}
          onChange={(e) => p.setN(Math.max(1, Math.min(max, Math.floor(Number(e.target.value) || 1))))} />
      </label>
      {(p.kind === 'array' || p.generatorId === 'dna') && (
        <>
          <label>Seed{' '}
            <input type="number" value={p.seed} disabled={isCustom} onChange={(e) => p.setSeed(Math.floor(Number(e.target.value) || 0))} />
          </label>
          <button onClick={() => p.setSeed(randomSeed())} disabled={isCustom}>New seed</button>
        </>
      )}
      {p.kind === 'array' ? (
        <>
          <label>Target{' '}
            <input type="number" value={p.target} onChange={(e) => { const v = Number(e.target.value); if (e.target.value !== '' && Number.isFinite(v)) p.setTarget(v); }} />
          </label>
          <button onClick={() => p.pickTarget(true)} title="Pick a value that is in the array">In the array</button>
          <button onClick={() => p.pickTarget(false)} title="Pick a value that is not in the array">Not in it</button>
        </>
      ) : (
        <form className="add-op" onSubmit={(e) => { e.preventDefault(); applyPattern(); }}>
          <label>Pattern{' '}
            <input value={draft} maxLength={MAX_PATTERN} spellCheck={false} onChange={(e) => setDraft(e.target.value)} onBlur={applyPattern}
              aria-label="Pattern to search for" style={{ width: 160, fontFamily: 'ui-monospace, Consolas, monospace' }} />
          </label>
          <button type="submit" disabled={!draft || draft === p.pattern}>Search</button>
          {!p.patternIsDefault && <button type="button" onClick={() => p.setPattern(null)}>Default</button>}
        </form>
      )}
    </>
  );
}
