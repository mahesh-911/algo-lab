import type { SearchAlgorithm } from '../searchTypes';
import { binarySearch, linearSearch, lowerBound, upperBound } from './array';
import { horspoolSearch, kmpSearch, naiveSearch, rabinKarpSearch } from './text';

export const SEARCH_ALGORITHMS: SearchAlgorithm[] = [
  linearSearch, binarySearch, lowerBound, upperBound,
  naiveSearch, kmpSearch, horspoolSearch, rabinKarpSearch,
];
