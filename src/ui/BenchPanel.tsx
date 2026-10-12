import { useEffect, useRef, useState } from 'react';
import { GENERATORS } from '../core/generators';
import { listSorts } from '../core/registry';
import type { BenchMessage, BenchRequest, BenchRow } from '../bench/protocol';

const fmt = (x: number | undefined) => (x === undefined ? '' : x.toLocaleString());

export function BenchPanel({ seed, custom }: { seed: number; custom: number[] | null }) {
  const [source, setSource] = useState<'generated' | 'custom'>('generated');
  const [sizes, setSizes] = useState('1000, 10000, 100000');
  const [repeats, setRepeats] = useState(3);
  const [rows, setRows] = useState<BenchRow[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const worker = useRef<Worker | null>(null);

  const stop = () => { worker.current?.terminate(); worker.current = null; setProgress(null); };
  useEffect(() => stop, []);

  const start = () => {
    stop();
    const useCustom = source === 'custom' && custom !== null;
    const ns = sizes.split(',').map((s) => Math.floor(Number(s.trim()))).filter((x) => x > 0);
    if (!useCustom && ns.length === 0) { setError('Enter at least one positive size, like 1000, 10000.'); return; }
    setRows([]); setError(null);
    const w = new Worker(new URL('../bench/worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    w.onmessage = (e: MessageEvent<BenchMessage>) => {
      const m = e.data;
      if (m.type === 'row') { setRows((r) => [...r, m.row]); setProgress({ done: m.done, total: m.total }); }
      else if (m.type === 'done') { w.terminate(); worker.current = null; setProgress(null); }
      else { setError(m.message); stop(); }
    };
    const req: BenchRequest = {
      ns, seed, repeats, custom: useCustom ? custom : undefined,
      generatorIds: GENERATORS.map((g) => g.id),
      algorithmIds: listSorts().map((a) => a.id),
    };
    setProgress({ done: 0, total: (useCustom ? 1 : ns.length * req.generatorIds.length) * req.algorithmIds.length });
    w.postMessage(req);
  };

  return (
    <div className="bench">
      <div className="row">
        <label>Inputs{' '}
          <select value={custom ? source : 'generated'} onChange={(e) => setSource(e.target.value as 'generated' | 'custom')}>
            <option value="generated">Generated (all input types)</option>
            {custom && <option value="custom">My custom input ({custom.length.toLocaleString()} numbers)</option>}
          </select>
        </label>
        {(source === 'generated' || !custom) &&
          <label>Sizes <input value={sizes} onChange={(e) => setSizes(e.target.value)} /></label>}
        <label>Repeats <input type="number" min={1} max={20} value={repeats}
          onChange={(e) => setRepeats(Math.max(1, Number(e.target.value) || 1))} /></label>
        {progress
          ? <button onClick={stop}>Stop ({progress.done}/{progress.total})</button>
          : <button onClick={start}>Run benchmark</button>}
        <span className="note">Every algorithm runs on the same inputs in a background worker.</span>
      </div>
      {error && <p className="error">{error}</p>}
      {rows.length === 0 && !progress && !error && <p className="note">Pick sizes and run to compare every algorithm on the same inputs.</p>}
      {rows.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>N</th><th>Input</th><th>Algorithm</th><th>Median ms</th><th>Comparisons</th><th>Swaps</th><th>Writes</th><th>Aux</th><th>OK</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className={r.skipped ? 'muted' : ''}>
                  <td>{fmt(r.n)}</td><td>{r.generator}</td><td>{r.algorithm}</td>
                  {r.skipped
                    ? <td colSpan={6}>{r.skipped}</td>
                    : <>
                        <td>{r.medianMs?.toFixed(2)}</td><td>{fmt(r.comparisons)}</td><td>{fmt(r.swaps)}</td>
                        <td>{fmt(r.writes)}</td><td>{fmt(r.auxPeak)}</td><td>{r.sorted ? '✓' : '✗'}</td>
                      </>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
