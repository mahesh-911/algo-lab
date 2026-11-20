import type { AnyDCAlgorithm } from '../dcTypes';
import { closestPair } from './closestPair';
import { karatsuba } from './karatsuba';
import { strassen } from './strassen';

export const DC_ALGORITHMS: AnyDCAlgorithm[] = [karatsuba, strassen, closestPair];
