import { useRef, useState } from 'react';
import { parseNumberPair, parsePoints } from '../../core/dc/inputs';
import { MAX_DIGITS, MAX_POINTS, type DCKind } from '../../core/dc/types';
import type { DCCustom } from '../../persist/labState';

interface Props {
  kind: DCKind;
  custom: DCCustom;
  onNumbers: (x: string, y: string) => void;
  onPoints: (xs: number[], ys: number[], text: string) => void;
}

export function DCInputPanel({ kind, custom, onNumbers, onPoints }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [error, setError] = useState<string | null>(null);
  if (kind === 'matrices') return <p className="note">Strassen uses generated matrices; pick the size, the values and where it switches to direct multiplication in the controls below.</p>;
  const numbers = kind === 'numbers';
  const use = () => {
    const text = ref.current?.value ?? '';
    if (numbers) { const r = parseNumberPair(text); if (!r.ok) { setError(r.error); return; } setError(null); onNumbers(r.input.x, r.input.y); }
    else { const r = parsePoints(text); if (!r.ok) { setError(r.error); return; } setError(null); onPoints(r.input.xs, r.input.ys, text); }
  };
  return (
    <div className="custom">
      <p className="note">{numbers
        ? `Two non-negative whole numbers, up to ${MAX_DIGITS} digits each, separated by a space or ×.`
        : `One point per line as "x, y", from 2 to ${MAX_POINTS} points.`}</p>
      <textarea ref={ref} spellCheck={false} aria-label={numbers ? 'Two numbers to multiply' : 'Points, one per line'}
        defaultValue={numbers ? (custom.numbers ? `${custom.numbers.x} × ${custom.numbers.y}` : '31415926 × 27182818') : (custom.points?.text ?? '10, 10\n40, 80\n42, 83\n90, 20\n60, 55\n15, 70')}
        onInput={() => setError(null)} />
      <div className="row"><button onClick={use}>{numbers ? 'Use these numbers' : 'Use these points'}</button></div>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
