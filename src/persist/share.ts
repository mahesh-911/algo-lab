import type { Category } from './labState';
import { peek } from './store';

/**
 * Shareable links: the open lab's settings (algorithm, input, size, seed…), its custom input when it is
 * small enough, and the playback step, packed into the URL fragment (never sent to a server).
 * Opening the link feeds those values through the normal loading and validation.
 */
export const SHARE_KEYS: Record<Category, { settings: string; custom?: string; playback?: string }> = {
  sorting: { settings: 'settings', custom: 'custom', playback: 'playback' },
  graph: { settings: 'graph-settings', custom: 'graph-custom', playback: 'graph-playback' },
  dp: { settings: 'dp-settings', custom: 'dp-custom', playback: 'dp-playback' },
  trees: { settings: 'tree-settings', custom: 'tree-custom', playback: 'tree-playback' },
  dsu: { settings: 'dsu-settings', custom: 'dsu-custom', playback: 'dsu-playback' },
  dc: { settings: 'dc-settings', custom: 'dc-custom', playback: 'dc-playback' },
  search: { settings: 'search-settings', custom: 'search-custom', playback: 'search-playback' },
  engine: { settings: 'engine-settings', custom: 'engine-corpus' },
  reference: { settings: 'reference-settings' },
};

export const MAX_LINK_CHARS = 16_000;
const PREFIX = '#share=';

interface Payload { v: 1; c: Category; s: unknown; u?: unknown; p?: unknown }

// Typed arrays don't survive JSON, so they are tagged on the way out and rebuilt on the way in.
const replacer = (_k: string, v: unknown) => (v instanceof Float64Array ? { $f64: Array.from(v) } : v);
const reviver = (_k: string, v: unknown) =>
  v && typeof v === 'object' && Array.isArray((v as { $f64?: unknown }).$f64) && (v as { $f64: unknown[] }).$f64.every((x) => typeof x === 'number')
    ? Float64Array.from((v as { $f64: number[] }).$f64) : v;

const toBase64Url = (bytes: Uint8Array) => {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromBase64Url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([bytes as Uint8Array<ArrayBuffer>]).stream().pipeThrough(stream)).arrayBuffer());
}
const canCompress = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

/** 'z' + deflate when the browser can, 'j' + plain JSON otherwise. */
export async function encodePayload(p: Payload): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(p, replacer));
  if (canCompress()) return `z${toBase64Url(await pipe(json, new CompressionStream('deflate-raw')))}`;
  return `j${toBase64Url(json)}`;
}

export async function decodePayload(code: string): Promise<Payload | null> {
  try {
    const kind = code[0], bytes = fromBase64Url(code.slice(1));
    const json = kind === 'z' ? await pipe(bytes, new DecompressionStream('deflate-raw')) : kind === 'j' ? bytes : null;
    if (!json) return null;
    const p = JSON.parse(new TextDecoder().decode(json), reviver) as Payload;
    return p && p.v === 1 && typeof p.c === 'string' && p.c in SHARE_KEYS ? p : null;
  } catch {
    return null;
  }
}

export interface ShareLink { url: string; customDropped: boolean }

/** A link to the lab as it is right now. Custom input is left out if it would make the link too long. */
export async function buildShareLink(category: Category, base = `${location.origin}${location.pathname}`): Promise<ShareLink> {
  const keys = SHARE_KEYS[category];
  const payload: Payload = { v: 1, c: category, s: peek(keys.settings) };
  if (keys.playback && peek(keys.playback) !== undefined) payload.p = peek(keys.playback);
  let customDropped = false;
  if (keys.custom && peek(keys.custom) != null) {
    const withCustom = await encodePayload({ ...payload, u: peek(keys.custom) });
    if (withCustom.length <= MAX_LINK_CHARS) return { url: `${base}${PREFIX}${withCustom}`, customDropped };
    customDropped = true;
  }
  return { url: `${base}${PREFIX}${await encodePayload(payload)}`, customDropped };
}

/**
 * Reads a share link from the URL fragment. Returns the values to use instead of stored ones; a custom
 * key maps to `undefined` when the link has none, so a lab never mixes the sender's settings with the
 * recipient's own custom data.
 */
export async function readShareLink(hash = location.hash): Promise<{ overrides: Map<string, unknown>; category: Category } | 'invalid' | null> {
  if (!hash.startsWith(PREFIX)) return null;
  const p = await decodePayload(hash.slice(PREFIX.length));
  if (!p) return 'invalid';
  const keys = SHARE_KEYS[p.c], overrides = new Map<string, unknown>();
  overrides.set('lab', { category: p.c });
  overrides.set(keys.settings, p.s);
  if (keys.custom) overrides.set(keys.custom, p.u);
  if (keys.playback) overrides.set(keys.playback, p.p);
  return { overrides, category: p.c };
}
