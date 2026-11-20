import { C_CALLS, C_FILLS, C_LOOKUPS, C_TRACE, VALUE, type DPInput } from '../../core/dp/types';
import { pseudo } from '../../pseudocode/pseudo';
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

const { code, L } = pseudo({
  base: 'dp[0] ← 0',
  call: 'for x ← 1 to amount',
  look: '  for each coin c ≤ x: best ← min(best, dp[x − c] + 1)',
  fill: '  dp[x] ← best   // ∞ if no coin fits',
  _trace: 'if dp[amount] = ∞: no answer',
  start: 'x ← amount   // walk back to list the coins',
  step: 'while x > 0: take a coin c with dp[x − c] = dp[x] − 1; x ← x − c',
});

export const coinChange: DPAlgorithm<'coins'> = {
  pseudocode: code,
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
    ctx.line(L.base);
    ctx.call(0, 0);
    ctx.fill(0, 0, 0, 0);
    for (let x = 1; x <= amount; x++) {
      ctx.line(L.call);
      ctx.call(0, x);
      ctx.line(L.look);
      let best = Infinity, which = -1;
      coins.forEach((c, k) => {
        if (c > x) return;
        const v = ctx.lookup(0, x - c);
        if (v + 1 < best) { best = v + 1; which = k; }
      });
      ctx.line(L.fill);
      ctx.fill(0, x, best, which < 0 ? 1 : which + 2);
    }
    if (ctx.peek(0, amount) === Infinity) return;
    let x = amount;
    ctx.line(L.start);
    ctx.trace(0, x);
    ctx.line(L.step);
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
