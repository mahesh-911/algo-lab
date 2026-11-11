import type { Entry } from './complexity';

const escape = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const PROPERTY_WORDS = new Set(['stable', 'unstable']);

/** Every query word must start a word somewhere in the entry (so "stable" doesn't match "unstable"). */
export function matchesQuery(e: Entry, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const flags = e.kind === 'algo'
    ? [e.stable === true ? 'stable' : e.stable === false ? 'unstable' : '']
    : [];
  const hay = [e.name, e.id, e.group, e.when, e.gotcha, ...(e.kind === 'ds' ? e.ops.map((o) => o.op) : [])].join(' ').toLowerCase();
  // Property words match the property, not prose: heap sort's notes say "not stable".
  return words.every((w) => (PROPERTY_WORDS.has(w) ? flags.includes(w) : new RegExp(`(^|[^a-z0-9])${escape(w)}`).test(hay)));
}
