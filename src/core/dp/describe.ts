import type { AnyDPAlgorithm } from '../../algorithms/dpTypes';
import { fmtVal } from '../../algorithms/dp/util';
import type { EventView } from '../engine/EventTape';
import { DEV, type DPInput } from './types';

export function cellName(algo: AnyDPAlgorithm, input: DPInput, rows: number, r: number, c: number): string {
  if (algo.cellName) return algo.cellName(r, c, input);
  return rows === 1 ? `dp[${c}]` : `dp[${r}][${c}]`;
}

export function describeDPEvent(ev: EventView | undefined, algo: AnyDPAlgorithm, input: DPInput, rows: number): string {
  if (!ev) return 'Start';
  const name = cellName(algo, input, rows, ev.a, ev.b);
  switch (ev.kind) {
    case DEV.call: return `Work on ${name}`;
    case DEV.lookup: return `Look up ${name} = ${fmtVal(ev.v)}`;
    case DEV.hit: return `Memo hit: ${name} = ${fmtVal(ev.v)} is already known`;
    case DEV.fill: return `${name} = ${fmtVal(ev.v)} (${algo.choiceLabel(ev.c, input)})`;
    case DEV.focus: return `Back in ${name}`;
    case DEV.trace: return `Trace back through ${name}`;
    case DEV.answer: return 'Add to the answer';
    default: return 'Step';
  }
}
