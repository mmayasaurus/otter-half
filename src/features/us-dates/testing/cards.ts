// Small builders for tests.
import type { CustomCardDoc, DateCard, DoneDoc, DrawDoc, Idea, PlanDoc, Row } from '../types';
import { DEFAULT_FILTERS } from '../types';
import type { PileCtx } from '../logic/pile';

export const ME = 'me';
export const YOU = 'you';
export const NOW = Date.UTC(2026, 5, 12, 12);
export const TODAY = '2026-06-12';

export const card = (id: string, over: Partial<DateCard> = {}): DateCard => ({
  id, title: `Idea ${id}`, how: ['One.', 'Two.'], emoji: '✨', cat: 'cozy', place: 'home', cost: 'free', len: 'evening',
  energy: 'low', apart: true, sameRoom: true, access: true, ...over,
});
export const cards = (from: number, to: number, over: Partial<DateCard> = {}): Idea[] =>
  Array.from({ length: to - from + 1 }, (_, i) => card(`d${String(from + i).padStart(3, '0')}`, over));

export const custom = (over: Partial<CustomCardDoc> = {}): CustomCardDoc => ({
  v: 1, title: 'Balcony picnic', emoji: '🧺', place: 'home', cost: 'free', len: 'evening', energy: 'low', apart: false, cat: 'ours', by: ME, at: 500, ...over,
});
export const plan = (cardId: string, over: Partial<PlanDoc> = {}): PlanDoc => ({
  v: 1, cardId, round: 1, title: `Idea ${cardId}`, emoji: '✨', cat: 'cozy', by: ME, at: NOW - 1000, ...over,
});
export const stamp = (cardId: string, over: Partial<DoneDoc> = {}): DoneDoc => {
  const round = over.round ?? 1;
  return { v: 1, planId: `${cardId}_${round}`, cardId, round, title: `Idea ${cardId}`, emoji: '✨', cat: 'cozy', day: TODAY, marks: { [ME]: NOW }, ...over };
};
export const draw = (id: string, over: Partial<DrawDoc> = {}): Row<DrawDoc> => ({
  id, v: 1, by: ME, at: NOW, filters: DEFAULT_FILTERS, relaxed: [], cardIds: ['x', 'y', 'z'], shake: 0, session: id, prev: [], ...over,
});

export interface PileParts {
  matches?: string[];
  matchedAt?: Record<string, number>;
  custom?: Record<string, CustomCardDoc>;
  pile?: Record<string, Partial<import('../types').PileDoc>>;
  plans?: Record<string, PlanDoc>;
  done?: Record<string, DoneDoc>;
}
export const pileCtx = (p: PileParts = {}): PileCtx => ({
  matches: p.matches ?? [],
  matchedAt: p.matchedAt ?? {},
  custom: new Map(Object.entries(p.custom ?? {})),
  pile: new Map(Object.entries(p.pile ?? {}).map(([id, d]) => [id, { v: 1, ...d }])),
  plans: new Map(Object.entries(p.plans ?? {})),
  done: new Map(Object.entries(p.done ?? {})),
});
