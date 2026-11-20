import { randomSeed } from '../../core/generators';
import { LEAF_SIZES, MATRIX_GENERATORS, MATRIX_SIZES, NUMBER_GENERATORS, POINT_GENERATORS } from '../../core/dc/inputs';
import { MAX_DIGITS, MAX_POINTS, type DCKind } from '../../core/dc/types';
import { CUSTOM_ID, type DCSettings } from '../../persist/labState';

interface Props {
  kind: DCKind;
  s: DCSettings;
  set: (patch: Partial<DCSettings>) => void;
  customLabel: string | null;
}

export function DCInputControls({ kind, s, set, customLabel }: Props) {
  const seedControls = (seed: number, key: 'numSeed' | 'matSeed' | 'ptSeed', disabled: boolean) => (
    <>
      <label>Seed <input type="number" value={seed} disabled={disabled} onChange={(e) => set({ [key]: Math.floor(Number(e.target.value) || 0) })} /></label>
      <button onClick={() => set({ [key]: randomSeed() })} disabled={disabled}>New seed</button>
    </>
  );
  if (kind === 'numbers') {
    const custom = s.numGen === CUSTOM_ID;
    return (
      <>
        <label>Numbers <select value={s.numGen} onChange={(e) => set({ numGen: e.target.value })}>
          {NUMBER_GENERATORS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          {customLabel && <option value={CUSTOM_ID}>{customLabel}</option>}
        </select></label>
        <label>Digits <input type="number" min={1} max={MAX_DIGITS} value={s.digits} disabled={custom}
          onChange={(e) => set({ digits: Math.max(1, Math.min(MAX_DIGITS, Math.floor(Number(e.target.value) || 1))) })} /></label>
        {s.numGen === 'random' || s.numGen === 'uneven' ? seedControls(s.numSeed, 'numSeed', custom) : null}
      </>
    );
  }
  if (kind === 'matrices') {
    return (
      <>
        <label>Matrices <select value={s.matGen} onChange={(e) => set({ matGen: e.target.value })}>
          {MATRIX_GENERATORS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select></label>
        <label>Size <select value={s.matN} onChange={(e) => set({ matN: Number(e.target.value) })}>
          {MATRIX_SIZES.map((n) => <option key={n} value={n}>{n}×{n}</option>)}
        </select></label>
        <label title="Below this size, multiply directly instead of recursing">Multiply directly at <select value={s.leaf} onChange={(e) => set({ leaf: Number(e.target.value) })}>
          {LEAF_SIZES.map((n) => <option key={n} value={n}>{n}×{n}</option>)}
        </select></label>
        {seedControls(s.matSeed, 'matSeed', false)}
      </>
    );
  }
  const custom = s.ptGen === CUSTOM_ID;
  return (
    <>
      <label>Points <select value={s.ptGen} onChange={(e) => set({ ptGen: e.target.value })}>
        {POINT_GENERATORS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        {customLabel && <option value={CUSTOM_ID}>{customLabel}</option>}
      </select></label>
      <label>Count <input type="number" min={2} max={MAX_POINTS} value={s.ptN} disabled={custom}
        onChange={(e) => set({ ptN: Math.max(2, Math.min(MAX_POINTS, Math.floor(Number(e.target.value) || 2))) })} /></label>
      {seedControls(s.ptSeed, 'ptSeed', custom)}
    </>
  );
}
