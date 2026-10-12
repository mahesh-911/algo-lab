import { useEffect, useRef, useState } from 'react';
import { GENERATORS } from '../core/generators';
import { listSorts } from '../core/registry';
import type { BenchMessage, BenchRequest } from '../bench/protocol';
import type { BenchSaved, CustomInput } from '../persist/labState';
import { save, saveSoon } from '../persist/store';

const fmt = (x: number | undefined) => (x === undefined ? '' : x.toLocaleString());

export function BenchPanel({ seed, custom, initial }: { seed: number; custom: CustomInput | null; initial: BenchSaved }) {
  const [state, setState] = useState<BenchSaved>(initial);
  const [error, setError] = useState<string | null>(null);
  const worker = useRef<Worker | null>(null);
  const running = state.status === 'running';

  // Persist: throttled while rows stream in, immediately when a run ends.
  useEffect(() => {
    if (running) saveSoon('bench', state, 500); else void save('bench', state);
  }, [state, running]);

  const kill = () => { worker.current?.terminate(); worker.current = null; };
  useEffect(() => kill, []);

  const stop = () => { kill(); setState((s) => ({ ...s, status: 'stopped' })); };

  const launch = (req: BenchRequest, request: NonNullable<BenchSaved['request']>, keepRows: boolean) => {
    kill();
    setError(null);
    const total = (req.custom ? 1 : req.ns.length * req.generatorIds.length) * req.algorithmIds.length;
    setState((s) => ({ ...s, status: 'running', request, total, done: req.skip ?? 0, rows: keepRows ? s.rows : [] }));
    const w = new Worker(new URL('../bench/worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    w.onmessage = (e: MessageEvent<BenchMessage>) => {
      const m = e.data;
      if (m.type === 'row') setState((s) => ({ ...s, rows: [...s.rows, m.row], done: m.done, total: m.total }));
      else if (m.type === 'done') { kill(); setState((s) => ({ ...s, status: 'done' })); }
      else { kill(); setError(m.message); setState((s) => ({ ...s, status: 'stopped' })); }
    };
    w.postMessage(req);
  };

  const start = () => {
    const useCustom = state.source === 'custom' && custom !== null;
    const ns = state.sizes.split(',').map((s) => Math.floor(Number(s.trim()))).filter((x) => x > 0);
    if (!useCustom && ns.length === 0) { setError('Enter at least one positive size, like 1000, 10000.'); return; }
    const request = {
      ns, seed, repeats: state.repeats,
      generatorIds: GENERATORS.map((g) => g.id),
      algorithmIds: listSorts().map((a) => a.id),
      customVersion: useCustom ? custom.version : undefined,
    };
    launch({ ...request, custom: useCustom ? custom.values : undefined }, request, false);
  };

  const r = state.request;
  const customChanged = r?.customVersion !== undefined && r.customVersion !== custom?.version;
  const canResume = (state.status === 'interrupted' || state.status === 'stopped') && r !== undefined && !customChanged && state.done < state.total;
  const resume = () => {
    if (!r) return;
    launch({ ...r, custom: r.customVersion !== undefined ? custom?.values : undefined, skip: state.done }, r, true);
  };

  const set = (patch: Partial<BenchSaved>) => setState((s) => ({ ...s, ...patch }));
  const progress = `${state.done}/${state.total}`;

  return (
    <div className="bench">
      <div className="row">
        <label>Inputs{' '}
          <select value={custom ? state.source : 'generated'} disabled={running}
            onChange={(e) => set({ source: e.target.value as 'generated' | 'custom' })}>
            <option value="generated">Generated (all input types)</option>
            {custom && <option value="custom">My custom input ({custom.values.length.toLocaleString()} numbers)</option>}
          </select>
        </label>
        {(state.source === 'generated' || !custom) &&
          <label>Sizes <input value={state.sizes} disabled={running} onChange={(e) => set({ sizes: e.target.value })} /></label>}
        <label>Repeats <input type="number" min={1} max={20} value={state.repeats} disabled={running}
          onChange={(e) => set({ repeats: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })} /></label>
        {running
          ? <button onClick={stop}>Stop ({progress})</button>
          : <button onClick={start}>Run benchmark</button>}
        {canResume && <button onClick={resume}>Resume ({progress})</button>}
        <span className="note">Every algorithm runs on the same inputs in a background worker.</span>
      </div>
      {state.status === 'interrupted' && (
        <p className="note">
          This benchmark was interrupted after {progress} results, probably by a reload.{' '}
          {canResume ? 'Resume continues from there.' : customChanged ? 'Your custom input changed since, so it can’t be resumed.' : ''}
        </p>
      )}
      {error && <p className="error">{error}</p>}
      {state.rows.length === 0 && !running && !error && <p className="note">Pick sizes and run to compare every algorithm on the same inputs.</p>}
      {state.rows.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>N</th><th>Input</th><th>Algorithm</th><th>Median ms</th><th>Comparisons</th><th>Swaps</th><th>Writes</th><th>Aux</th><th>OK</th></tr></thead>
            <tbody>
              {state.rows.map((row, i) => (
                <tr key={i} className={row.skipped ? 'muted' : ''}>
                  <td>{fmt(row.n)}</td><td>{row.generator}</td><td>{row.algorithm}</td>
                  {row.skipped
                    ? <td colSpan={6}>{row.skipped}</td>
                    : <>
                        <td>{row.medianMs?.toFixed(2)}</td><td>{fmt(row.comparisons)}</td><td>{fmt(row.swaps)}</td>
                        <td>{fmt(row.writes)}</td><td>{fmt(row.auxPeak)}</td><td>{row.sorted ? '✓' : '✗'}</td>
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
