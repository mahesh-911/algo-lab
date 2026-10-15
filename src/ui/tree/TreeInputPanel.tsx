import { useRef, useState } from 'react';
import { formatOps, parseOps, type OpsParseResult } from '../../core/tree/ops';
import { MAX_TREE_OPS, type Op } from '../../core/tree/types';
import type { TreeCustomInput } from '../../persist/labState';

const EXAMPLE = '# insert, delete or search; a bare number means insert\ninsert 50, insert 30, insert 70\n20, 40, 60, 80\nsearch 60\ndelete 30\ndelete 50\ninsert 1..5';

interface Props { current: TreeCustomInput | null; currentOps: Op[]; onUse: (ops: Op[], text: string) => void }

export function TreeInputPanel({ current, currentOps, onUse }: Props) {
  const textRef = useRef<HTMLTextAreaElement>(null);
  const [result, setResult] = useState<OpsParseResult | null>(null);
  const check = () => { const r = parseOps(textRef.current?.value ?? ''); setResult(r); return r; };
  const use = () => { const r = check(); if (r.ok) onUse(r.ops, textRef.current?.value ?? ''); };
  const copyCurrent = () => { if (textRef.current) { textRef.current.value = formatOps(currentOps); setResult(null); } };
  return (
    <div className="custom">
      <p className="note">
        One or more operations per line, separated by commas: <code>insert 5</code>, <code>delete 5</code>, <code>search 5</code>
        (or <code>+5</code>, <code>-5</code>, <code>?5</code>). A bare number inserts it, and <code>insert 1..10</code> inserts a range.
        Up to {MAX_TREE_OPS.toLocaleString()} operations; every tree structure runs the same list.
      </p>
      <textarea ref={textRef} spellCheck={false} defaultValue={current?.text ?? EXAMPLE} onInput={() => setResult(null)} aria-label="Tree operations" />
      <div className="row">
        <button onClick={use}>Use these operations</button>
        <button onClick={check}>Check</button>
        <button onClick={copyCurrent} disabled={!currentOps.length}>Start from the current workload</button>
      </div>
      {result && !result.ok && <p className="error">{result.error}</p>}
      {result?.ok && <p className="note">{result.ops.length} operations.</p>}
    </div>
  );
}
