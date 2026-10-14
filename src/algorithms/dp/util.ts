import { ANSWER } from '../../core/dp/types';

export const answerItems = (state: readonly Float64Array[]): number[] => Array.from(state[ANSWER].subarray(1, 1 + state[ANSWER][0]));
export const fmtVal = (x: number) => (Number.isNaN(x) ? '' : x === Infinity ? '∞' : Number.isInteger(x) ? String(x) : x.toFixed(2));
export const range = (n: number) => Array.from({ length: n }, (_, i) => String(i));
export const clip = (s: string, max = 60) => (s.length > max ? `${s.slice(0, max)}…` : s);
