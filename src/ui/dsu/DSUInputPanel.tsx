import { useRef, useState } from 'react';
import { parseDSU, type DSUParseResult, type DSUWorkload } from '../../core/dsu/ops';
import { MAX_DSU_ELEMENTS, MAX_DSU_OPS } from '../../core/dsu/types';
import type { DSUCustomInput } from '../../persist/labState';

const EXAMPLE = '# elements are numbered from 0\nelements 8\nunion 0 1, union 2 3, union 0 2\nunion 4 5, union 6 7, union 4 6\nconnected 1 3\nconnected 3 5\nunion 3 7\nfind 1\nconnected 1 6';

export function DSUInputPanel({ current, onUse }: { current: DSUCustomInput | null; onUse: (w: DSUWorkload, text: string) => void }) {
  const textRef = useRef<HTMLTextAreaElement>(null);
  const [result, setResult] = useState<DSUParseResult | null>(null);
  const check = () => { const r = parseDSU(textRef.current?.value ?? ''); setResult(r); return r; };
  const use = () => { const r = check(); if (r.ok) onUse(r.workload, textRef.current?.value ?? ''); };
  return (
    <div className="custom">
      <p className="note">
        <code>union a b</code> merges two sets, <code>find a</code> walks to a's root, <code>connected a b</code> asks whether they share one
        (short forms: <code>u</code>, <code>f</code>, <code>c</code>). Separate with commas or new lines. <code>elements 20</code> sets how many
        elements there are; otherwise it's the largest number used + 1. Up to {MAX_DSU_ELEMENTS.toLocaleString()} elements and {MAX_DSU_OPS.toLocaleString()} operations.
      </p>
      <textarea ref={textRef} spellCheck={false} defaultValue={current?.text ?? EXAMPLE} onInput={() => setResult(null)} aria-label="Union-find operations" />
      <div className="row">
        <button onClick={use}>Use these operations</button>
        <button onClick={check}>Check</button>
      </div>
      {result && !result.ok && <p className="error">{result.error}</p>}
      {result?.ok && <p className="note">{result.workload.ops.length} operations on {result.workload.n} elements.</p>}
    </div>
  );
}
