/// <reference lib="webworker" />
import { generateInput, getGenerator } from '../core/generators';
import { getSort } from '../core/registry';
import { countSort, numberOptions, timeSort } from '../core/Runner';
import type { BenchMessage, BenchRequest, BenchRow } from './protocol';

const post = (m: BenchMessage) => (self as unknown as { postMessage(m: BenchMessage): void }).postMessage(m);
const median = (xs: number[]) => { const s = xs.slice().sort((a, b) => a - b); return s[s.length >> 1]; };

interface Case { label: string; input: () => number[]; n: number }

function cases(req: BenchRequest): Case[] {
  if (req.custom) { const c = req.custom; return [{ label: 'Custom', input: () => c, n: c.length }]; }
  return req.ns.flatMap((n) => req.generatorIds.map((gid) => ({
    label: getGenerator(gid).name, n, input: () => generateInput(gid, n, req.seed),
  })));
}

self.onmessage = (e: MessageEvent<BenchRequest>) => {
  const req = e.data;
  try {
    const all = cases(req);
    const total = all.length * req.algorithmIds.length;
    let done = 0;
    for (const c of all) {
      const input = c.input(); // same input for every algorithm
      for (const aid of req.algorithmIds) {
        const algo = getSort(aid);
        const row: BenchRow = { algorithm: algo.name, generator: c.label, n: c.n };
        if (c.n > algo.maxBenchN) {
          row.skipped = `skipped above n=${algo.maxBenchN.toLocaleString()}`;
        } else {
          try {
            const counted = countSort(algo, input, numberOptions); // streaming: counts, no buffer
            const times: number[] = [];
            for (let r = 0; r < req.repeats; r++) times.push(timeSort(algo, input, numberOptions).timeMs);
            Object.assign(row, {
              medianMs: median(times), comparisons: counted.metrics.comparisons, swaps: counted.metrics.swaps,
              writes: counted.metrics.writes, auxPeak: counted.metrics.auxPeak, sorted: counted.sorted,
            });
          } catch (err) {
            // e.g. counting sort on decimals: skip this cell, keep the rest of the benchmark going
            row.skipped = err instanceof Error ? err.message : String(err);
          }
        }
        post({ type: 'row', row, done: ++done, total });
      }
    }
    post({ type: 'done' });
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
