/// <reference lib="webworker" />
import { runSearchCompare, runSearchTrace, searchTransferList, type SearchRequest } from './searchJob';

self.onmessage = (e: MessageEvent<SearchRequest>) => {
  const w = self as unknown as Worker;
  if (e.data.type === 'compare') { w.postMessage(runSearchCompare(e.data)); return; }
  const r = runSearchTrace(e.data);
  w.postMessage(r, searchTransferList(r));
};
