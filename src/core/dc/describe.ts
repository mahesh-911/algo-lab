import type { EventView } from '../engine/EventTape';
import { DEV, type CallInfo, type DCKind } from './types';

const num = (v: number) => (Number.isInteger(v) ? v.toLocaleString() : v.toFixed(2));

export function describeDCEvent(ev: EventView | undefined, kind: DCKind, calls: readonly CallInfo[]): string {
  if (!ev) return 'Start';
  const c = calls[ev.a];
  switch (ev.kind) {
    case DEV.enter: return `Call on ${c.label}: ${c.role}`;
    case DEV.leave: return `Return ${c.result} from ${c.label}`;
    case DEV.base: return kind === 'numbers' ? `One digit each: multiply directly (${c.label})` : `${c.size}×${c.size} is small enough: multiply directly, ${num(ev.v)} multiplications`;
    case DEV.split:
      return kind === 'numbers' ? `Split each number ${num(ev.v)} digits from the right`
        : kind === 'matrices' ? `Split A and B into four ${num(ev.v)}×${num(ev.v)} quadrants` : `Divide the points at x = ${num(ev.v)}`;
    case DEV.sums: return kind === 'numbers' ? 'Add x₁ + x₀ and y₁ + y₀ for the third product' : `Form the ten sums S₁ … S₁₀ (${num(ev.v)} additions)`;
    case DEV.combine: return kind === 'numbers' ? 'Combine: z₂·10²ᵐ + (z₁ − z₂ − z₀)·10ᵐ + z₀' : `Combine the seven products into C (${num(ev.v)} additions)`;
    case DEV.strip: return `Strip: ${ev.b} point${ev.b === 1 ? '' : 's'} within δ = ${num(ev.v)} of the dividing line`;
    case DEV.dist: return `Distance between points ${ev.a} and ${ev.b}: ${num(ev.v)}`;
    case DEV.best: return `New closest pair: points ${ev.a} and ${ev.b}, distance ${num(ev.v)}`;
    default: return 'Step';
  }
}
