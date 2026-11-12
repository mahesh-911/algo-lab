/** Intersecting sorted posting lists with two pointers, shortest lists first. */

export interface MergeStep {
  round: number;        // which pair is being merged (0 = the two shortest lists)
  i: number; j: number; // pointers into the running result (a) and the next list (b)
  a: number; b: number; // the document ids under the pointers
  action: 'match' | 'advance-a' | 'advance-b';
}

export interface IntersectResult {
  order: number[];      // list indices, shortest first
  rounds: { left: number[]; right: number[]; out: number[] }[];
  result: number[];
  steps: MergeStep[];
  comparisons: number;
}

export function intersectTwo(a: readonly number[], b: readonly number[], round = 0, steps?: MergeStep[]): number[] {
  const out: number[] = [];
  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    const action = a[i] === b[j] ? 'match' : a[i] < b[j] ? 'advance-a' : 'advance-b';
    steps?.push({ round, i, j, a: a[i], b: b[j], action });
    if (action === 'match') { out.push(a[i]); i++; j++; } else if (action === 'advance-a') i++; else j++;
  }
  return out;
}

export function intersectAll(lists: readonly (readonly number[])[]): IntersectResult {
  const order = lists.map((_, i) => i).sort((x, y) => lists[x].length - lists[y].length || x - y);
  const steps: MergeStep[] = [], rounds: IntersectResult['rounds'] = [];
  if (!lists.length) return { order, rounds, result: [], steps, comparisons: 0 };
  let acc = [...lists[order[0]]];
  for (let r = 1; r < order.length; r++) {
    const right = [...lists[order[r]]];
    const out = intersectTwo(acc, right, r - 1, steps);
    rounds.push({ left: acc, right, out });
    acc = out;
    if (!acc.length) break; // nothing left can match: stop early
  }
  return { order, rounds, result: acc, steps, comparisons: steps.length };
}

/** Documents containing at least one list's id (for the "any word" fallback). */
export function unionAll(lists: readonly (readonly number[])[]): number[] {
  return [...new Set(lists.flat())].sort((a, b) => a - b);
}
