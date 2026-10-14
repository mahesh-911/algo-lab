import { C_CALLS, C_FILLS, C_LOOKUPS, C_TRACE, VALUE, type DPInput } from '../../core/dp/types';
import type { DPAlgorithm } from '../dpTypes';
import { answerItems, range } from './util';

type Coins = Extract<DPInput, { kind: 'coins' }>;

/** Biggest-coin-first, for comparison. Returns null when it gets stuck. */
export function greedyCoins({ coins, amount }: Coins): number[] | null {
  const out: number[] = [];
  let left = amount;
  for (const c of [...coins].sort((x, y) => y - x)) while (left >= c) { out.push(c); left -= c; }
  return left === 0 ? out : null;
}

export const coinChange: DPAlgorithm<'coins'> = {
  id: 'coins', name: 'Coin change (fewest coins)', kind: 'coins',
  purpose: 'Fewest coins that add up to the amount, with unlimited coins of each value.',
  recurrence: ['dp[0] = 0', 'dp[x] = 1 + min over coins c ≤ x of dp[x − c]', '∞ when no coin combination works'],
  complexity: { time: 'O(amount · coins)', space: 'O(amount)' },
  counters: [C_CALLS, C_LOOKUPS, C_FILLS, C_TRACE], maxSize: 2000,
  choiceLabel: (c, { coins }) => (c === 0 ? 'zero needs no coins' : c === 1 ? 'impossible with these coins' : `last coin ${coins[c - 2]}`),
  shape: ({ amount }: Coins) => ({ rows: 1, cols: amount + 1, colLabels: range(amount + 1), colTitle: 'amount' }),
  cellName: (_r, c) => `dp[${c}]`,
  answerCapacity: ({ amount }) => amount,
  run(ctx, { coins, amount }) {
    ctx.call(0, 0);
    ctx.fill(0, 0, 0, 0);
    for (let x = 1; x <= amount; x++) {
      ctx.call(0, x);
      let best = Infinity, which = -1;
      coins.forEach((c, k) => {
        if (c > x) return;
        const v = ctx.lookup(0, x - c);
        if (v + 1 < best) { best = v + 1; which = k; }
      });
      ctx.fill(0, x, best, which < 0 ? 1 : which + 2);
    }
    if (ctx.peek(0, amount) === Infinity) return;
    let x = amount;
    ctx.trace(0, x);
    while (x > 0) {
      const c = coins.find((coin) => coin <= x && ctx.peek(0, x - coin) === ctx.peek(0, x) - 1)!;
      ctx.answer(c);
      x -= c;
      ctx.trace(0, x);
    }
  },
  summarize(input, st) {
    const best = st[VALUE][input.amount];
    if (best === Infinity) return [`${input.amount} can't be made from coins ${input.coins.join(', ')}.`];
    const used = answerItems(st).sort((a, b) => b - a);
    const greedy = greedyCoins(input);
    const show = (xs: number[]) => (xs.length > 12 ? `${xs.slice(0, 12).join(' + ')} + …` : xs.join(' + ') || '0');
    return [
      `Fewest coins for ${input.amount}: ${best} (${show(used)})`,
      greedy === null ? 'Biggest-coin-first (greedy) gets stuck and finds no answer.'
        : greedy.length > best ? `Greedy would use ${greedy.length} coins (${show(greedy)}): DP beats it.`
          : 'Greedy finds an optimal answer here too.',
    ];
  },
};
