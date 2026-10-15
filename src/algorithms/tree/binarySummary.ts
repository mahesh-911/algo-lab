import { binaryHeight, binaryInOrder } from '../../core/tree/inspect';

export function binarySummary(state: readonly Float64Array[], extra: string[] = []): string[] {
  const keys = binaryInOrder(state).length, h = binaryHeight(state);
  const best = keys === 0 ? 0 : Math.ceil(Math.log2(keys + 1));
  const lines = [`${keys} key${keys === 1 ? '' : 's'}, height ${h}.`];
  if (keys > 0) lines.push(`A perfectly balanced binary tree would need height ${best}.`);
  if (keys >= 8 && h >= keys * 0.8) lines.push('This tree has degenerated into a linked list: searches take O(n).');
  return [...lines, ...extra];
}
