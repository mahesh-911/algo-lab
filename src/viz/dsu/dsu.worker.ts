/// <reference lib="webworker" />
import { dsuTransferList, runDSUCompare, runDSUTrace, type DSURequest } from './dsuTraceJob';

self.onmessage = (e: MessageEvent<DSURequest>) => {
  const w = self as unknown as Worker;
  if (e.data.type === 'compare') { w.postMessage(runDSUCompare(e.data)); return; }
  const r = runDSUTrace(e.data);
  w.postMessage(r, dsuTransferList(r));
};
