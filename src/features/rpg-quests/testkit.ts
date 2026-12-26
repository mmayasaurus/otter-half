// Small makers for this folder's tests. Never imported by code that ships.
import { buildIndex } from '@/kits/rpg-engine';
import type { YarnEntry } from '@/kits/rpg-engine';
import type { Job, JobGoal } from './model';
import type { DrawCtx } from './draw';
import type { Evidence } from './evidence';

export const DAY = 86_400_000;
export const T0 = Date.parse('2026-06-01T00:00:00Z');
export const dayKey = (n: number): string => new Date(T0 + n * DAY).toISOString().slice(0, 10);
export const diff = (a: string, b: string): number => Math.round((Date.parse(b) - Date.parse(a)) / DAY);

export const job = (id: string, goal: JobGoal, o: Partial<Job> = {}): Job =>
  ({ id, title: id, text: '', pair: false, weight: 10, minChapter: 0, n: 1, goal, gone: false, ...o });

export const POOL: Job[] = [
  job('t-settle', { k: 'settle' }), job('t-family', { k: 'settle', family: 'socks' }), job('t-splice', { k: 'splice' }), job('t-check', { k: 'check' }),
  job('t-kettle', { k: 'kettle' }), job('t-untie', { k: 'untie' }), job('t-cash', { k: 'cash' }), job('t-scene', { k: 'node', kind: 'scene' }),
  job('h-gift', { k: 'gift' }), job('h-errand', { k: 'errand' }), job('h-upgrade', { k: 'upgrade' }), job('h-craft', { k: 'craft' }), job('h-fish', { k: 'fish' }),
  job('p-camp', { k: 'kettle' }, { pair: true }), job('p-splice', { k: 'splice' }, { pair: true }), job('p-sync', { k: 'insync' }, { pair: true }),
];
export const ctx = (n = 0, o: Partial<DrawCtx> = {}): DrawCtx => ({
  seed: 'seed', today: dayKey(n), startOfToday: T0 + n * DAY, diff, chapterIndex: 0, jobs: POOL, countable: () => true, needsPartner: (j) => j.goal.k === 'gift',
  partnerPlays: true, counterOf: (g) => (g.k === 'fish' ? 7 : g.k === 'insync' ? 2 : undefined), ...o,
});

let id = 0;
export const yarn = (kind: string, by: YarnEntry['by'], data: YarnEntry['data'] = {}, at = T0 + 3_600_000): YarnEntry =>
  ({ id: `y${++id}`, at, by, kind, chapterId: 'ch0', data });
export const evidence = (entries: YarnEntry[], o: Partial<Evidence> = {}): Evidence => ({ yarn: entries, receipts: [], counters: {}, index: null, ...o });
export type Index = ReturnType<typeof buildIndex>;
