import { SORTING_ALGORITHMS } from '../algorithms/sorting';
import type { SortAlgorithm } from '../algorithms/types';

export type CategoryId = 'sorting' | 'graph' | 'trees' | 'dp' | 'dsu' | 'dc' | 'search' | 'engine' | 'reference' | 'geometry';

export const CATEGORIES: { id: CategoryId; label: string; enabled: boolean }[] = [
  { id: 'sorting', label: 'Sorting', enabled: true },
  { id: 'graph', label: 'Graph', enabled: true },
  { id: 'dp', label: 'Dynamic programming', enabled: true },
  { id: 'trees', label: 'Tree data structures', enabled: true },
  { id: 'dsu', label: 'Disjoint sets (union-find)', enabled: true },
  { id: 'dc', label: 'Divide & conquer', enabled: true },
  { id: 'search', label: 'Searching', enabled: true },
  { id: 'engine', label: 'How a search engine works', enabled: true },
  { id: 'reference', label: 'Interview prep', enabled: true },
  { id: 'geometry', label: 'Geometry', enabled: false },
];

const sorts = new Map<string, SortAlgorithm>();
for (const a of SORTING_ALGORITHMS) {
  if (sorts.has(a.id)) throw new Error(`Duplicate algorithm id "${a.id}"`);
  sorts.set(a.id, a);
}

export const listSorts = (): SortAlgorithm[] => [...sorts.values()];
export function getSort(id: string): SortAlgorithm {
  const a = sorts.get(id);
  if (!a) throw new Error(`Unknown algorithm "${id}"`);
  return a;
}
