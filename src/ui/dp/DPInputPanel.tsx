import { useRef, useState } from 'react';
import type { AnyDPAlgorithm } from '../../algorithms/dpTypes';
import { DP_EXAMPLES, DP_FORMAT_HELP, parseDP, type DPParseResult } from '../../core/dp/parseDP';
import type { DPCustomInput } from '../../persist/labState';

interface Props { algo: AnyDPAlgorithm; current: DPCustomInput | undefined; onUse: (input: Omit<DPCustomInput, 'version'>) => void }

/** Remount per input kind (key={algo.kind}) so each kind keeps its own text. */
export function DPInputPanel({ algo, current, onUse }: Props) {
  const textRef = useRef<HTMLTextAreaElement>(null);
  const [result, setResult] = useState<DPParseResult | null>(null);
  const check = () => { const r = parseDP(algo.kind, textRef.current?.value ?? '', algo.maxSize); setResult(r); return r; };
  const use = () => { const r = check(); if (r.ok) onUse({ input: r.input, text: textRef.current?.value ?? '' }); };
  return (
    <div className="custom">
      <p className="note">{DP_FORMAT_HELP[algo.kind]} Lines starting with # are comments. Limit for {algo.name}: {algo.maxSize.toLocaleString()}.</p>
      <textarea ref={textRef} spellCheck={false} defaultValue={current?.text ?? DP_EXAMPLES[algo.kind]} onInput={() => setResult(null)} aria-label="DP input" />
      <div className="row">
        <button onClick={use}>Use this input</button>
        <button onClick={check}>Check</button>
        {current && <span className="note">A custom input is saved for this kind of problem.</span>}
      </div>
      {result && !result.ok && <p className="error">{result.error}</p>}
      {result?.ok && <p className="note">Looks good.</p>}
    </div>
  );
}
