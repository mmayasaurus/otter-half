// Small builders for the tests. Titles come from the invented ones in copy.ts.
import type { Item, Night } from '../types';

export const ALEX = 'm_alex';
export const SAM = 'm_sam';
export const BOTH = [ALEX, SAM];
export const T0 = Date.UTC(2026, 11, 1, 12);
export const DAY = 86_400_000;

export const item = (id: string, over: Partial<Item> = {}): Item => ({
  v: 1, id, title: `Seven Kinds of Fog ${id}`, kind: 'film', who: 'both', by: ALEX, pos: 'a0', state: 'want', round: 1,
  createdAt: T0, createdBy: ALEX, pending: false, ...over,
});
export const night = (id: string, over: Partial<Night> = {}): Night => ({
  v: 1, id, by: ALEX, at: T0, kind: 'any', pool: ['x', 'y'], rev: 1, pending: false, ...over,
});
