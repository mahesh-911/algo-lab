/// <reference lib="webworker" />
import { runMeasurement } from '../../reference/measure';

self.onmessage = (e: MessageEvent<{ id: string }>) => {
  const w = self as unknown as Worker;
  try {
    w.postMessage({ ok: true, result: runMeasurement(e.data.id) });
  } catch (err) {
    w.postMessage({ ok: false, id: e.data.id, error: err instanceof Error ? err.message : String(err) });
  }
};
