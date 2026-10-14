import type { EventView } from '../engine/EventTape';
import { fmtNum } from '../../algorithms/graph/summaries';
import { EV, type Graph } from './types';

export function describeGraphEvent(ev: EventView | undefined, g: Graph): string {
  if (!ev) return 'Start';
  const L = (u: number) => g.labels[u] ?? String(u);
  const edge = (e: number) => {
    const { u, v, w } = g.edges[e];
    return `${L(u)} ${g.directed ? '→' : '–'} ${L(v)}${g.weighted ? ` (w ${fmtNum(w)})` : ''}`;
  };
  switch (ev.kind) {
    case EV.setDist: return `Set distance of ${L(ev.a)} to ${fmtNum(ev.v)}`;
    case EV.discover:
      return ev.b >= 0 ? `Discover ${L(ev.a)} from ${L(ev.b)}${Number.isFinite(ev.v) ? `, distance ${fmtNum(ev.v)}` : ''}` : `Add ${L(ev.a)} to the frontier`;
    case EV.visit: return `Visit ${L(ev.a)}`;
    case EV.examine: return `Look at edge ${edge(ev.a)}`;
    case EV.relax: return `Improve ${L(ev.b)} via ${L(ev.c)}: now ${fmtNum(ev.v)}`;
    case EV.stale: return `Skip an outdated queue entry for ${L(ev.a)}`;
    case EV.tree: return `Add ${edge(ev.a)} to the tree`;
    case EV.reject: return `Reject ${edge(ev.a)}: it would close a cycle`;
    case EV.finish: return `Finish ${L(ev.a)}`;
    case EV.output: return `Output ${L(ev.a)} (position ${ev.b + 1})`;
    case EV.cycle: return `Stuck: ${ev.a} node${ev.a === 1 ? '' : 's'} wait on a cycle`;
    case EV.backtrack: return `Back to ${L(ev.a)}`;
    default: return 'Step';
  }
}
