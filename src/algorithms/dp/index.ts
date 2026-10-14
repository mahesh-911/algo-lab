import { asAny, type AnyDPAlgorithm } from '../dpTypes';
import { coinChange } from './coinChange';
import { editDistance } from './editDistance';
import { fibMemo, fibNaive } from './fibonacci';
import { knapsack } from './knapsack';
import { lcs } from './lcs';

export const DP_ALGORITHMS: AnyDPAlgorithm[] = [
  asAny(fibNaive), asAny(fibMemo), asAny(lcs), asAny(editDistance), asAny(knapsack), asAny(coinChange),
];
