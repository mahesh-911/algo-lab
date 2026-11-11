import { useRef, useState } from 'react';
import { checkText, parseArray, type ArrayParseResult } from '../../core/search/inputs';
import { MAX_ARRAY, MAX_TEXT, type SearchKind } from '../../core/search/types';
import type { SearchCustom } from '../../persist/labState';

interface Props {
  kind: SearchKind;
  custom: SearchCustom;
  onUseArray: (values: number[], text: string) => void;
  onUseText: (text: string) => void;
}

export function SearchInputPanel({ kind, custom, onUseArray, onUseText }: Props) {
  const arrayRef = useRef<HTMLTextAreaElement>(null), textRef = useRef<HTMLTextAreaElement>(null);
  const [arrayResult, setArrayResult] = useState<ArrayParseResult | null>(null);
  const [textError, setTextError] = useState<string | null>(null);
  const [textLen, setTextLen] = useState(custom.text?.text.length ?? 0);

  if (kind === 'array') {
    const check = () => { const r = parseArray(arrayRef.current?.value ?? ''); setArrayResult(r); return r; };
    return (
      <div className="custom">
        <p className="note">Numbers separated by commas, spaces or new lines, up to {MAX_ARRAY.toLocaleString()}. They are sorted for you, since binary search needs sorted data.</p>
        <textarea ref={arrayRef} spellCheck={false} defaultValue={custom.array?.text ?? '3, 8, 8, 8, 15, 21, 21, 34, 55, 89'} onInput={() => setArrayResult(null)} aria-label="Numbers to search" />
        <div className="row">
          <button onClick={() => { const r = check(); if (r.ok) onUseArray(r.values, arrayRef.current?.value ?? ''); }}>Use these numbers</button>
          <button onClick={check}>Check</button>
        </div>
        {arrayResult && !arrayResult.ok && <p className="error">{arrayResult.error}</p>}
        {arrayResult?.ok && <p className="note">{arrayResult.values.length.toLocaleString()} numbers{arrayResult.wasSorted ? ', already sorted' : ', which will be sorted'}.</p>}
      </div>
    );
  }
  const use = () => {
    const text = textRef.current?.value ?? '';
    const why = checkText(text, 'x');
    setTextError(why);
    if (!why) onUseText(text);
  };
  return (
    <div className="custom">
      <p className="note">Paste any text, up to {MAX_TEXT.toLocaleString()} characters. Set the pattern in the controls below. Spaces and line breaks count as characters.</p>
      <textarea ref={textRef} spellCheck={false} defaultValue={custom.text?.text ?? ''} placeholder="Paste a paragraph, some code, or a DNA string…"
        onInput={(e) => { setTextError(null); setTextLen((e.target as HTMLTextAreaElement).value.length); }} aria-label="Text to search in" />
      <div className="row">
        <button onClick={use}>Use this text</button>
        <span className={textLen > MAX_TEXT ? 'error' : 'note'}>{textLen.toLocaleString()} / {MAX_TEXT.toLocaleString()} characters</span>
      </div>
      {textError && <p className="error">{textError}</p>}
    </div>
  );
}
