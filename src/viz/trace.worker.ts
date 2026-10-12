/// <reference lib="webworker" />
import { runTraceJob, transferList, type TraceRequest } from './traceJob';

self.onmessage = (e: MessageEvent<TraceRequest>) => {
  const result = runTraceJob(e.data);
  (self as unknown as Worker).postMessage(result, transferList(result));
};
