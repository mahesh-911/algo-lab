/// <reference lib="webworker" />
import { dpTransferList, runDPTraceJob, type DPTraceRequest } from './dpTraceJob';

self.onmessage = (e: MessageEvent<DPTraceRequest>) => {
  const result = runDPTraceJob(e.data);
  (self as unknown as Worker).postMessage(result, dpTransferList(result));
};
