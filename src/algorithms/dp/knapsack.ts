import { C_CALLS, C_FILLS, C_LOOKUPS, C_TRACE, VALUE, type DPInput } from '../../core/dp/types';
import { pseudo } from '../../pseudocode/pseudo';
import type { DPAlgorithm } from '../dpTypes';
import { answerItems, range } from './util';

type Knap = Extract<DPInput, { kind: 'knapsack' }>;

const { code, L } = pseudo({
  _rows: 'for i ← 0 to n   // items considered so far',
  call: '  for w ← 0 to W   // capacity',
  base: '    if i = 0: dp[i][w] ← 0',
  skip: '    skip ← dp[i−1][w]',
  take: '    if wᵢ ≤ w: take ← dp[i−1][w − wᵢ] + vᵢ',
  takeWins: '    dp[i][w] ← take if take > skip',
  skipWins: '    else dp[i][w] ← skip',
  _trace: 'w ← W   // walk back to list the items',
  start: 'start at dp[n][W]',
  _loop: 'for i ← n down to 1',
  step: '  if dp[i][w] ≠ dp[i−1][w]: item i was taken; w ← w − wᵢ',
});

export const knapsack: DPAlgorithm<'knapsack'> = {
  pseudocode: code,
  id: 'knapsack', name: '0/1 knapsack', kind: 'knapsack',
  purpose: 'Most value that fits in the bag; each item is taken whole or left behind.',
  recurrence: [
    'dp[i][w] = best value using the first i items with capacity w',
    'skip item i:  dp[i−1][w]',
    'take item i (if it fits):  dp[i−1][w − wᵢ] + vᵢ',
    'dp[i][w] = max(skip, take)',
  ],
  complexity: { time: 'O(n·W)', space: 'O(n·W)' },
  counters: [C_CALLS, C_LOOKUPS, C_FILLS, C_TRACE], maxSize: 60,
  choiceLabel: (c) => ['no items', 'skip this item', 'take this item'][c] ?? '',
  shape: ({ items, capacity }: Knap) => ({
    rows: items.length + 1, cols: capacity + 1,
    rowLabels: ['none', ...items.map((it, k) => `#${k + 1} w${it.w} v${it.v}`)], colLabels: range(capacity + 1),
    rowTitle: 'items', colTitle: 'capacity',
  }),
  answerCapacity: ({ items }) => items.length,
  run(ctx, { items, capacity }) {
    for (let i = 0; i <= items.length; i++) {
      for (let w = 0; w <= capacity; w++) {
        ctx.line(L.call);
        ctx.call(i, w);
        if (i === 0) { ctx.line(L.base); ctx.fill(i, w, 0, 0); continue; }
        const { w: wi, v: vi } = items[i - 1];
        ctx.line(L.skip);
        const skip = ctx.lookup(i - 1, w);
        if (wi <= w) {
          ctx.line(L.take);
          const take = ctx.lookup(i - 1, w - wi) + vi;
          if (take > skip) { ctx.line(L.takeWins); ctx.fill(i, w, take, 2); continue; }
        }
        ctx.line(L.skipWins);
        ctx.fill(i, w, skip, 1);
      }
    }
    let w = capacity;
    ctx.line(L.start);
    ctx.trace(items.length, w);
    ctx.line(L.step);
    for (let i = items.length; i > 0; i--) {
      if (ctx.peek(i, w) !== ctx.peek(i - 1, w)) { ctx.answer(i - 1); w -= items[i - 1].w; }
      ctx.trace(i - 1, w);
    }
  },
  summarize({ items, capacity }, st) {
    const chosen = answerItems(st).reverse();
    const weight = chosen.reduce((s, k) => s + items[k].w, 0);
    return [
      `Best value ${st[VALUE][st[VALUE].length - 1]} using weight ${weight} of ${capacity}.`,
      chosen.length ? `Take items ${chosen.map((k) => `#${k + 1}`).join(', ')}.` : 'Nothing fits.',
      'A row where the path moves left took that item.',
    ];
  },
};
