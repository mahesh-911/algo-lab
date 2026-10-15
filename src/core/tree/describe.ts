import type { EventView } from '../engine/EventTape';
import { BKEY, KEY, M_T, META, OP_NAMES, TEV, type Op } from './types';

/** `state` is the frame right after the event, so node keys are as the event left them. */
export function describeTreeEvent(ev: EventView | undefined, ops: readonly Op[], st: readonly Float64Array[] | null, binary: boolean): string {
  if (!ev || !st) return 'Start';
  const K = 2 * st[META][M_T] - 1;
  const bkey = (x: number, i: number) => st[BKEY][x * K + i];
  const key = (n: number) => st[KEY][n];
  switch (ev.kind) {
    case TEV.opStart: return `Operation ${ev.a + 1} of ${ops.length}: ${OP_NAMES[ev.b]} ${ev.v}`;
    case TEV.step: {
      const k = key(ev.a);
      return ev.b === 0 ? `${ev.v} < ${k}: go left` : ev.b === 2 ? `${ev.v} > ${k}: go right` : `${ev.v} = ${k}`;
    }
    case TEV.succ: return `Walk to the successor (smallest key on the right): ${key(ev.a)}`;
    case TEV.visit: return 'Read this node (one disk read)';
    case TEV.bcompare: {
      const k = bkey(ev.a, ev.b);
      return ev.c === 0 ? `${ev.v} < ${k}: stop scanning here` : ev.c === 2 ? `${ev.v} > ${k}: keep scanning right` : `${ev.v} = ${k}`;
    }
    case TEV.create: return `Attach ${ev.v} as a new leaf`;
    case TEV.remove: return `Remove node ${ev.v}`;
    case TEV.setKey: return binary ? `Copy the successor ${ev.v} into this node` : `Replace the key with ${ev.v} (taken from a leaf below)`;
    case TEV.rotate: return `Rotate ${ev.b === 0 ? 'left' : 'right'}: ${key(ev.c)} moves up, ${key(ev.a)} moves down`;
    case TEV.height: return `Height of ${key(ev.a)} is now ${ev.v}`;
    case TEV.split: return `Child is full: split it, middle key ${bkey(ev.a, ev.b)} moves up`;
    case TEV.merge: return 'Both children are minimal: merge them with the key between them';
    case TEV.borrow: return ev.c === 0 ? 'Borrow a key from the left sibling (it rotates through the parent)' : 'Borrow a key from the right sibling (it rotates through the parent)';
    case TEV.newRoot: return st[META][1] < 0 ? 'Start with an empty root' : 'Root is full: add a new root above it (the tree grows taller)';
    case TEV.shrinkRoot: return 'Root has no keys left: its only child becomes the root (the tree gets shorter)';
    case TEV.insertKey: return `Insert ${ev.v} into this leaf`;
    case TEV.removeKey: return `Remove ${ev.v} from this leaf`;
    case TEV.found: return 'Found it';
    case TEV.notFound: return 'Not in the tree';
    case TEV.duplicate: return 'Already in the tree: nothing to insert';
    case TEV.opEnd: return ev.b === 1 ? `Done: ${OP_NAMES[ops[ev.a]?.type ?? 0]} ${ops[ev.a]?.key} ✓` : `Done: ${OP_NAMES[ops[ev.a]?.type ?? 0]} ${ops[ev.a]?.key} had no effect`;
    default: return 'Step';
  }
}
