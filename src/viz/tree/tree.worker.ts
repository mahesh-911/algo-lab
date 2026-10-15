/// <reference lib="webworker" />
import { runTreeCompare, runTreeTrace, treeTransferList, type TreeRequest } from './treeTraceJob';

self.onmessage = (e: MessageEvent<TreeRequest>) => {
  const w = self as unknown as Worker;
  if (e.data.type === 'compare') { w.postMessage(runTreeCompare(e.data)); return; }
  const r = runTreeTrace(e.data);
  w.postMessage(r, treeTransferList(r));
};
