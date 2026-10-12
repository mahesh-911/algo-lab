/// <reference lib="webworker" />
import { generateInput, getGenerator } from '../core/generators';
import { getSort } from '../core/registry';
import { countSort, numberOptions, timeSort } from '../core/Runner';
import type { BenchMessage, BenchRequest, BenchRow } from './protocol';

/** ~5-10 s of work per cell. Quadratic sorts at their 10k limit need ~100M. */
export const MAX_BENCH_STEPS = 300_000_000;

const post = (m: BenchMessage) => (self as unknown as { postMessage(m: BenchMessage): void }).postMessage(m);
const median = (xs: number[]) => { const s = xs.slice().sort((a, b) => a - b); return s[s.length >> 1]; };

interface Case { label: string; input: () => number[]; n: number }

function cases(req: BenchRequest): Case[] {
  if (req.custom) { const c = req.custom; return [{ label: 'Custom', input: () => Array.from(c), n: c.length }]; }
  return req.ns.flatMap((n) => req.generatorIds.map((gid) => ({
    label: getGenerator(gid).name, n, input: () => generateInput(gid, n, req.seed),
  })));
}

function benchCell(algorithmId: string, c: Case, input: number[], repeats: number): BenchRow {
  const algo = getSort(algorithmId);
  const row: BenchRow = { algorithm: algo.name, generator: c.label, n: c.n };
  if (c.n > algo.maxBenchN) {
    row.skipped = `skipped above n=${algo.maxBenchN.toLocaleString()}`;
    return row;
  }
  try {
    // Streaming count first; it also guards timing, which only runs if counting finished in budget.
    const counted = countSort(algo, input, numberOptions, MAX_BENCH_STEPS);
    const times: number[] = [];
    for (let r = 0; r < repeats; r++) times.push(timeSort(algo, input, numberOptions).timeMs);
    Object.assign(row, {
      medianMs: median(times), comparisons: counted.metrics.comparisons, swaps: counted.metrics.swaps,
      writes: counted.metrics.writes, auxPeak: counted.metrics.auxPeak, sorted: counted.sorted,
    });
  } catch (err) {
    // e.g. counting sort on decimals: skip this cell, keep the rest of the benchmark going
    row.skipped = err instanceof Error ? err.message : String(err);
  }
  return row;
}

self.onmessage = (e: MessageEvent<BenchRequest>) => {
  const req = e.data;
  try {
    const all = cases(req);
    const perCase = req.algorithmIds.length;
    const total = all.length * perCase;
    const skip = req.skip ?? 0;
    let done = skip;
    all.forEach((c, ci) => {
      if ((ci + 1) * perCase <= skip) return; // whole case already finished
      const input = c.input(); // same input for every algorithm
      req.algorithmIds.forEach((aid, ai) => {
        if (ci * perCase + ai < skip) return;
        post({ type: 'row', row: benchCell(aid, c, input, req.repeats), done: ++done, total });
      });
    });
    post({ type: 'done' });
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
