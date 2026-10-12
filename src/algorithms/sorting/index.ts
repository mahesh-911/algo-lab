import type { SortAlgorithm } from '../types';
import { bubbleSort } from './bubble';
import { insertionSort } from './insertion';
import { selectionSort } from './selection';
import { mergeSort } from './merge';
import { quickSort, quickSortMiddle } from './quick';
import { heapSort } from './heap';
import { shellSort } from './shell';
import { countingSort } from './counting';
import { radixSort } from './radix';

export const SORTING_ALGORITHMS: SortAlgorithm[] = [
  bubbleSort, insertionSort, selectionSort, mergeSort, quickSort, quickSortMiddle,
  heapSort, shellSort, countingSort, radixSort,
];
