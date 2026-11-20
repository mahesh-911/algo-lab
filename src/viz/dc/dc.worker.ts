/// <reference lib="webworker" />
import { dcTransferList, runDCBench, runDCTrace, type DCRequest } from './dcJob';

self.onmessage = (e: MessageEvent<DCRequest>) => {
  const w = self as unknown as Worker;
  if (e.data.type === 'bench') { w.postMessage(runDCBench(e.data)); return; }
  const r = runDCTrace(e.data);
  w.postMessage(r, dcTransferList(r));
};
