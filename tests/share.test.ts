import { describe, expect, it } from 'vitest';
import { decodePayload, encodePayload, readShareLink, SHARE_KEYS } from '../src/persist/share';
import { loadLab } from '../src/persist/labState';

describe('share links', () => {
  it('round-trip settings, custom input (typed arrays included) and playback', async () => {
    const custom = { version: 3, values: Float64Array.from([5, 1, 4.5]) };
    const code = await encodePayload({ v: 1, c: 'sorting', s: { algorithmId: 'heap', generatorId: 'custom', n: 3 }, u: custom, p: { runKey: 'k', cursor: 7 } });
    const back = await decodePayload(code);
    expect(back).toMatchObject({ c: 'sorting', s: { algorithmId: 'heap' }, p: { cursor: 7 } });
    expect((back!.u as typeof custom).values).toBeInstanceOf(Float64Array);
    expect(Array.from((back!.u as typeof custom).values)).toEqual([5, 1, 4.5]);
  });

  it('compresses: a large corpus fits in a link', async () => {
    const corpus = '## Page\nlinks: Other\n' + 'the quick brown fox jumps over the lazy dog. '.repeat(200);
    const code = await encodePayload({ v: 1, c: 'engine', s: { view: 'try' }, u: corpus });
    expect(code.startsWith('z')).toBe(true);
    expect(code.length).toBeLessThan(corpus.length / 5);
  });

  it('rejects junk and unknown labs instead of throwing', async () => {
    expect(await decodePayload('zNOT-BASE64!!')).toBeNull();
    expect(await decodePayload('j' + btoa('{"v":1,"c":"hacking"}'))).toBeNull();
    expect(await readShareLink('#share=zzzz')).toBe('invalid');
    expect(await readShareLink('#other')).toBeNull();
  });

  it('a link opens its lab, with its settings validated, and never mixes in local custom data', async () => {
    const code = await encodePayload({ v: 1, c: 'graph', s: { algorithmId: 'dijkstra', generatorId: 'custom', n: 99999, seed: 5 } });
    const link = await readShareLink(`#share=${code}`);
    if (!link || link === 'invalid') throw new Error('expected a link');
    expect(link.category).toBe('graph');
    expect(link.overrides.has(SHARE_KEYS.graph.custom!)).toBe(true);
    expect(link.overrides.get(SHARE_KEYS.graph.custom!)).toBeUndefined();
    const lab = await loadLab(link.overrides);
    expect(lab.category).toBe('graph');
    expect(lab.graph.settings.algorithmId).toBe('dijkstra');
    expect(lab.graph.settings.generatorId).not.toBe('custom'); // no custom graph in the link: falls back
    expect(lab.graph.custom).toBeNull();
  });

  it('every lab has a share entry', () => {
    for (const c of ['sorting', 'graph', 'dp', 'trees', 'dsu', 'dc', 'search', 'engine', 'reference']) expect(SHARE_KEYS).toHaveProperty(c);
  });
});
