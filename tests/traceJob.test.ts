import { describe, expect, it } from 'vitest';
import { StepTape } from '../src/core/StepTape';
import { Timeline } from '../src/core/Timeline';
import { runTraceJob, transferList } from '../src/viz/traceJob';

describe('trace job (runs in the visualization worker)', () => {
  it('produces a timeline that ends sorted, for generated and custom input', () => {
    const custom = Float64Array.from([5, -2, 7.5, 0, 3, 3, 1e3]);
    for (const source of [
      { kind: 'generated' as const, generatorId: 'reversed', n: 300, seed: 1 },
      { kind: 'custom' as const, values: custom, version: 1 },
    ]) {
      const r = runTraceJob({ id: 1, algorithmId: 'merge', source });
      expect(r.ok).toBe(true);
      if (!r.ok) continue;
      const tl = new Timeline(new StepTape(r.tape), r.checkpoints);
      const end = Array.from(tl.frameAt(tl.length).values);
      expect(end).toEqual(Array.from(r.initial).sort((a, b) => a - b));
      expect(tl.frameAt(tl.length).metrics).toEqual(r.metrics);
      expect(transferList(r)).toHaveLength(7);
    }
  });

  it('reports errors as data instead of throwing', () => {
    const tooBig = runTraceJob({ id: 2, algorithmId: 'bubble', source: { kind: 'generated', generatorId: 'reversed', n: 500, seed: 1 }, maxSteps: 1000 });
    expect(tooBig.ok).toBe(false);
    if (!tooBig.ok) expect(tooBig.error).toMatch(/too many to visualize/);

    const decimals = runTraceJob({ id: 3, algorithmId: 'counting', source: { kind: 'custom', values: Float64Array.from([1.5, 2]), version: 1 } });
    expect(decimals.ok).toBe(false);
    if (!decimals.ok) expect(decimals.error).toMatch(/integer/);
  });

  it('does not mutate the custom input it was given', () => {
    const values = Float64Array.from([3, 1, 2]);
    runTraceJob({ id: 4, algorithmId: 'quick', source: { kind: 'custom', values, version: 1 } });
    expect(Array.from(values)).toEqual([3, 1, 2]);
  });
});
