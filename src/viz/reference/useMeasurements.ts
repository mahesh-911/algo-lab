import { useCallback, useEffect, useRef, useState } from 'react';
import type { MeasureResult } from '../../reference/measure';

export type MeasureState = { status: 'running' } | { status: 'done'; result: MeasureResult } | { status: 'error'; error: string };

type Reply = { ok: true; result: MeasureResult } | { ok: false; id: string; error: string };

/** Runs growth measurements off the main thread, one worker per run; results are kept by measurement id. */
export function useMeasurements() {
  const [byId, setById] = useState<Record<string, MeasureState>>({});
  const workers = useRef(new Map<string, Worker>());

  useEffect(() => () => { for (const w of workers.current.values()) w.terminate(); }, []);

  const run = useCallback((id: string) => {
    workers.current.get(id)?.terminate();
    const w = new Worker(new URL('./measure.worker.ts', import.meta.url), { type: 'module' });
    workers.current.set(id, w);
    setById((s) => ({ ...s, [id]: { status: 'running' } }));
    const finish = (state: MeasureState) => {
      w.terminate();
      workers.current.delete(id);
      setById((s) => ({ ...s, [id]: state }));
    };
    w.onmessage = (e: MessageEvent<Reply>) => finish(e.data.ok ? { status: 'done', result: e.data.result } : { status: 'error', error: e.data.error });
    w.onerror = (e) => finish({ status: 'error', error: e.message || 'The measurement failed.' });
    w.postMessage({ id });
  }, []);

  return { byId, run };
}
