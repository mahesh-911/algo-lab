import { useRef, useState } from 'react';
import { MAX_CUSTOM_N, parseNumbers, type ParseResult } from '../core/parseNumbers';

const PREVIEW_CHARS = 200_000; // keep the textarea responsive for huge files

interface Props { current: number | null; onUse: (values: number[]) => void }

export function CustomInputPanel({ current, onUse }: Props) {
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileText = useRef<string | null>(null); // full file contents when the textarea only shows a preview
  const [result, setResult] = useState<ParseResult | null>(null);
  const [fileNote, setFileNote] = useState<string | null>(null);

  const check = (): ParseResult => {
    const text = fileText.current ?? textRef.current?.value ?? '';
    const r = parseNumbers(text);
    setResult(r);
    return r;
  };

  const use = () => { const r = check(); if (r.ok) onUse(r.values); };

  const loadFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const big = text.length > PREVIEW_CHARS;
    fileText.current = big ? text : null;
    if (textRef.current) textRef.current.value = big ? `${text.slice(0, PREVIEW_CHARS)}\n…` : text;
    setFileNote(big ? `${file.name} is large, so only the start is shown. The whole file will be used.` : `Loaded ${file.name}.`);
    setResult(parseNumbers(text));
  };

  const onEdit = () => { fileText.current = null; setFileNote(null); setResult(null); };

  return (
    <div className="custom">
      <p className="note">
        Paste numbers separated by commas, spaces or new lines. Brackets are fine, so <code>[5, 3, 8, 1]</code> works.
        Up to {MAX_CUSTOM_N.toLocaleString()} numbers.
      </p>
      <textarea ref={textRef} spellCheck={false} onInput={onEdit}
        placeholder={'8, 3, 7, 1, 5\nor one number per line'} aria-label="Numbers to sort" />
      <div className="row">
        <button onClick={use}>Use these numbers</button>
        <button onClick={check}>Check</button>
        <label className="file-btn">
          Load from file…
          <input type="file" accept=".txt,.csv,.json,text/plain" onChange={(e) => { void loadFile(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {current !== null && <span className="note">Current custom input: {current.toLocaleString()} numbers (saved)</span>}
      </div>
      {fileNote && <p className="note">{fileNote}</p>}
      {result && !result.ok && <p className="error">{result.error}</p>}
      {result?.ok && (
        <p className="note">
          {result.stats.n.toLocaleString()} numbers, from {result.stats.min} to {result.stats.max},{' '}
          {result.stats.unique.toLocaleString()} unique.
          {!result.stats.allIntegers && ' Contains decimals, so counting sort and radix sort will be skipped.'}
          {result.stats.n > 20_000 && ' Large inputs may be too big to visualize; the Benchmark tab handles any size.'}
        </p>
      )}
    </div>
  );
}
