import { GENERATORS } from '../core/generators';
import { listSorts } from '../core/registry';
import type { BenchRow } from '../bench/protocol';
import { load, storageAvailable } from './store';

export const CUSTOM_ID = 'custom';
export type Tab = 'visualize' | 'input' | 'benchmark';

export interface Settings {
  algorithmId: string;
  generatorId: string;
  n: number;
  seed: number;
  speed: number;
  tab: Tab;
}

export interface CustomInput { version: number; values: Float64Array }

/** Where playback was, tied to the exact run it belongs to. */
export interface Playback { runKey: string; cursor: number }

export type BenchStatus = 'idle' | 'running' | 'done' | 'stopped' | 'interrupted';

export interface BenchSaved {
  source: 'generated' | 'custom';
  sizes: string;
  repeats: number;
  rows: BenchRow[];
  status: BenchStatus;
  done: number;
  total: number;
  /** What was run, so an interrupted run can resume where it stopped. */
  request?: { ns: number[]; generatorIds: string[]; algorithmIds: string[]; seed: number; repeats: number; customVersion?: number };
}

export interface LabState {
  persistent: boolean;
  settings: Settings;
  custom: CustomInput | null;
  playback: Playback | null;
  bench: BenchSaved;
}

export const DEFAULT_SETTINGS: Settings = { algorithmId: 'quick', generatorId: 'random', n: 40, seed: 42, speed: 60, tab: 'visualize' };
export const DEFAULT_BENCH: BenchSaved = { source: 'generated', sizes: '1000, 10000, 100000', repeats: 3, rows: [], status: 'idle', done: 0, total: 0 };

const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);

/** Load everything, discarding anything stale or malformed (e.g. an algorithm that no longer exists). */
export async function loadLab(): Promise<LabState> {
  const [persistent, s, c, p, b] = await Promise.all([
    storageAvailable(),
    load<Partial<Settings>>('settings'),
    load<CustomInput>('custom'),
    load<Playback>('playback'),
    load<BenchSaved>('bench'),
  ]);

  const custom = c && c.values instanceof Float64Array && isInt(c.version) ? c : null;
  const algoIds = new Set(listSorts().map((a) => a.id));
  const genIds = new Set(GENERATORS.map((g) => g.id));

  const settings: Settings = { ...DEFAULT_SETTINGS };
  if (s) {
    if (typeof s.algorithmId === 'string' && algoIds.has(s.algorithmId)) settings.algorithmId = s.algorithmId;
    if (typeof s.generatorId === 'string' && (genIds.has(s.generatorId) || (s.generatorId === CUSTOM_ID && custom))) settings.generatorId = s.generatorId;
    if (isInt(s.n) && s.n >= 0) settings.n = s.n;
    if (isInt(s.seed)) settings.seed = s.seed;
    if (typeof s.speed === 'number' && s.speed > 0) settings.speed = s.speed;
    if (s.tab === 'visualize' || s.tab === 'input' || s.tab === 'benchmark') settings.tab = s.tab;
  }

  const playback = p && typeof p.runKey === 'string' && isInt(p.cursor) ? p : null;

  let bench = DEFAULT_BENCH;
  if (b && Array.isArray(b.rows)) {
    bench = { ...DEFAULT_BENCH, ...b };
    if (bench.source === 'custom' && !custom) bench.source = 'generated';
    // A run that was still going when the page went away was interrupted, not finished.
    if (bench.status === 'running') bench.status = 'interrupted';
  }

  return { persistent, settings, custom, playback, bench };
}
