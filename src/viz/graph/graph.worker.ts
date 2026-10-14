/// <reference lib="webworker" />
import { graphTransferList, runGraphTraceJob, type GraphTraceRequest } from './graphTraceJob';

self.onmessage = (e: MessageEvent<GraphTraceRequest>) => {
  const result = runGraphTraceJob(e.data);
  (self as unknown as Worker).postMessage(result, graphTransferList(result));
};
