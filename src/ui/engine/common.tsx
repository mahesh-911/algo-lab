import type { Snippet } from '../../searchEngine/search';

export const fmt = (x: number, digits = 2) => x.toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: digits });
export const int = (x: number) => x.toLocaleString();

export function SnippetText({ snippet }: { snippet: Snippet }) {
  return <>{snippet.parts.map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>))}</>;
}

/** Doc id chip used in posting lists. */
export function DocChip({ id, title, tone, label }: { id: number; title: string; tone?: 'match' | 'a' | 'b' | 'dim' | 'out'; label?: string }) {
  return <span className={`doc-chip ${tone ?? ''}`} title={title}>{label ?? id}</span>;
}

export function QueryBox({ value, onChange, placeholder, label }: { value: string; onChange: (q: string) => void; placeholder?: string; label: string }) {
  return (
    <input className="query-box" type="search" value={value} spellCheck={false} placeholder={placeholder} aria-label={label}
      onChange={(e) => onChange(e.target.value.slice(0, 200))} />
  );
}
