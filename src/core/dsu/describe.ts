import type { EventView } from '../engine/EventTape';
import { DEV, DSU_OP_NAMES, OP_FIND, type DSUOp } from './types';

export function describeDSUEvent(ev: EventView | undefined, ops: readonly DSUOp[]): string {
  if (!ev) return 'Start: every element is its own set';
  switch (ev.kind) {
    case DEV.opStart: return `Operation ${ev.a + 1} of ${ops.length}: ${ev.b === OP_FIND ? `find ${ev.c}` : `${DSU_OP_NAMES[ev.b]} ${ev.c} ${ev.v}`}`;
    case DEV.hop: return `${ev.a} is not a root: follow its pointer to ${ev.b}`;
    case DEV.root: return `${ev.a} is a root: it names this set`;
    case DEV.compress: return `Path compression: point ${ev.a} straight at root ${ev.b}`;
    case DEV.link: return `Link: root ${ev.a} now points to root ${ev.b} (the two sets are one)`;
    case DEV.rankUp: return `Equal ranks, so the new root's rank grows to ${ev.v}`;
    case DEV.same: return `Same root: already in one set, nothing to do`;
    case DEV.answer: return ev.b === 1 ? 'Same root: connected' : 'Different roots: not connected';
    case DEV.opEnd: {
      const op = ops[ev.a];
      return op ? `Done: ${op.type === OP_FIND ? `find ${op.a}` : `${DSU_OP_NAMES[op.type]} ${op.a} ${op.b}`}` : 'Done';
    }
    default: return 'Step';
  }
}
