import { describe, expect, it } from 'vitest';
import { MAX_CUSTOM_N, parseNumbers } from '../src/core/parseNumbers';

const values = (text: string) => {
  const r = parseNumbers(text);
  if (!r.ok) throw new Error(r.error);
  return r.values;
};

describe('parseNumbers', () => {
  it('accepts every common separator, mixed', () => {
    expect(values('5 3 8 1')).toEqual([5, 3, 8, 1]);
    expect(values('5,3,8,1')).toEqual([5, 3, 8, 1]);
    expect(values('[5, 3, 8, 1]')).toEqual([5, 3, 8, 1]);
    expect(values('5\n3\r\n8\t1')).toEqual([5, 3, 8, 1]);
    expect(values('(5; 3, 8\n1)')).toEqual([5, 3, 8, 1]);
    expect(values('  ,5,, 3 ,\n\n')).toEqual([5, 3]);
  });

  it('accepts negatives, decimals and exponents', () => {
    expect(values('-5 +3 2.5 .5 1e3 -2E-1')).toEqual([-5, 3, 2.5, 0.5, 1000, -0.2]);
  });

  it('reports the first bad token with its line', () => {
    const r = parseNumbers('1, 2\n3, abc, 4');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/"abc" on line 2.*item 4/);
  });

  it('rejects hex, NaN, Infinity and empty input', () => {
    for (const bad of ['0x10', 'NaN', 'Infinity', '1e999', '1-2', '']) expect(parseNumbers(bad).ok, bad).toBe(false);
  });

  it('computes stats', () => {
    const r = parseNumbers('3 1 3 2.5');
    expect(r.ok && r.stats).toEqual({ n: 4, min: 1, max: 3, allIntegers: false, unique: 3 });
  });

  it('handles a million numbers quickly and enforces the cap', () => {
    const text = Array.from({ length: 1_000_000 }, (_, i) => (i * 7919) % 1_000_003).join(',');
    const t0 = performance.now();
    expect(values(text)).toHaveLength(1_000_000);
    expect(performance.now() - t0).toBeLessThan(3000);
    expect(parseNumbers('1 '.repeat(MAX_CUSTOM_N + 1)).ok).toBe(false);
  });
});
