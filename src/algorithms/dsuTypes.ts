import type { Pseudocode } from '../pseudocode/pseudo';

export interface DSUVariant {
  id: string;
  name: string;
  purpose: string;
  byRank: boolean;
  compress: boolean;
  /** Cost of one find, as textbooks state it. */
  findCost: string;
  /** Shown beside the visualization; only the lines this variant runs. */
  pseudocode: Pseudocode;
}
