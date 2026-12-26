// The Yes pile: what is in it, rounds, plan ids and where a card stands (spec 4.5). Pure.
import { COST_RANK, LENGTH_RANK, type CustomCardDoc, type DoneDoc, type Idea, type LocalDay, type PileDoc, type PlanDoc } from '../types';
import { daysBetween } from './dates';

/** Everything the pile is derived from. Maps are keyed by document id. */
export interface PileCtx {
  matches: readonly string[];
  matchedAt: Readonly<Record<string, number>>;
  custom: ReadonlyMap<string, CustomCardDoc>;
  pile: ReadonlyMap<string, PileDoc>;
  plans: ReadonlyMap<string, PlanDoc>;
  done: ReadonlyMap<string, DoneDoc>;
}

export interface PileEntry {
  cardId: string;
  since: number;
  source: 'match' | 'ours' | 'jar';
}

export type IdeaState = 'tucked' | 'did-it-happen' | 'pencilled' | 'in-pile' | 'done' | 'not-in-pile';

/** An unanswered plan stops being mentioned after this many days. */
export const LAPSE_DAYS = 14;

export function roundsDone(cardId: string, done: ReadonlyMap<string, DoneDoc>): number {
  let top = 0;
  for (const d of done.values()) if (d.cardId === cardId && !d.removedAt && d.round > top) top = d.round;
  return top;
}
export const nextRound = (cardId: string, done: ReadonlyMap<string, DoneDoc>): number => roundsDone(cardId, done) + 1;
/** The plan and the stamp of a card's current round share this id, on both phones, even offline. */
export const planIdFor = (cardId: string, done: ReadonlyMap<string, DoneDoc>): string => `${cardId}_${nextRound(cardId, done)}`;

const wanted = (cardId: string, ctx: PileCtx): number => ctx.pile.get(cardId)?.rounds ?? 1;

function sourceOf(cardId: string, ctx: PileCtx): PileEntry['source'] | null {
  if (ctx.matches.includes(cardId)) return 'match';
  const mine = ctx.custom.get(cardId);
  if (mine && !mine.deletedAt) return 'ours';
  return ctx.pile.get(cardId)?.added === 'jar' ? 'jar' : null;
}

/** Did it get here by a match, by our own hand or by the jar? */
export const hasSource = (cardId: string, ctx: PileCtx): boolean => sourceOf(cardId, ctx) !== null;

export function inPile(cardId: string, ctx: PileCtx): boolean {
  return sourceOf(cardId, ctx) !== null
    && !ctx.pile.get(cardId)?.tucked
    && roundsDone(cardId, ctx.done) < wanted(cardId, ctx);
}

function sinceOf(cardId: string, source: PileEntry['source'], ctx: PileCtx): number {
  const doc = ctx.pile.get(cardId);
  if (doc?.againAt) return doc.againAt;
  if (source === 'match') return ctx.matchedAt[cardId] ?? 0;
  if (source === 'ours') return ctx.custom.get(cardId)?.at ?? 0;
  return doc?.addedAt ?? 0;
}

/** Every card in the pile, newest first. */
export function pileEntries(ctx: PileCtx): PileEntry[] {
  const jar = [...ctx.pile].filter(([, p]) => p.added === 'jar').map(([id]) => id);
  const out: PileEntry[] = [];
  for (const cardId of new Set([...ctx.matches, ...ctx.custom.keys(), ...jar])) {
    const source = sourceOf(cardId, ctx);
    if (source && inPile(cardId, ctx)) out.push({ cardId, source, since: sinceOf(cardId, source, ctx) });
  }
  return out.sort((a, b) => b.since - a.since || (a.cardId < b.cardId ? -1 : 1));
}

/** Cards somebody tucked away and that would be in the pile otherwise. */
export function tuckedIds(ctx: PileCtx): string[] {
  return [...ctx.pile]
    .filter(([id, p]) => p.tucked === true && sourceOf(id, ctx) !== null)
    .sort(([a, x], [b, y]) => (y.tuckedAt ?? 0) - (x.tuckedAt ?? 0) || (a < b ? -1 : 1))
    .map(([id]) => id);
}

/** The open plan of a card's current round, whatever its day; null when there is none or it was unpencilled. */
export function openPlan(cardId: string, ctx: PileCtx): (PlanDoc & { id: string; day: LocalDay }) | null {
  const id = planIdFor(cardId, ctx.done);
  const plan = ctx.plans.get(id);
  return plan?.day && !plan.cancelledAt ? { ...plan, id, day: plan.day } : null;
}

export function ideaState(cardId: string, ctx: PileCtx, today: LocalDay): IdeaState {
  if (ctx.pile.get(cardId)?.tucked) return 'tucked';
  const plan = openPlan(cardId, ctx);
  if (plan) {
    const past = daysBetween(plan.day, today);
    if (past <= 0) return 'pencilled';
    if (past <= LAPSE_DAYS) return 'did-it-happen';
  }
  if (inPile(cardId, ctx)) return 'in-pile';
  const rounds = roundsDone(cardId, ctx.done);
  return rounds >= 1 && rounds >= wanted(cardId, ctx) ? 'done' : 'not-in-pile';
}

/** Plans still ahead (or today), soonest first. */
export function comingUp(ctx: PileCtx, today: LocalDay): (PlanDoc & { id: string; day: LocalDay })[] {
  return [...ctx.plans]
    .filter(([id, p]) => id === planIdFor(p.cardId, ctx.done) && ideaState(p.cardId, ctx, today) === 'pencilled')
    .flatMap(([, p]) => openPlan(p.cardId, ctx) ?? [])
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.id < b.id ? -1 : 1));
}

export type PileSort = 'newest' | 'shortest' | 'free';

/** Newest keeps the entries' own order; the other two are stable on top of it. */
export function sortPile<T extends { card: Idea }>(rows: readonly T[], sort: PileSort): T[] {
  if (sort === 'shortest') return [...rows].sort((a, b) => LENGTH_RANK[a.card.len] - LENGTH_RANK[b.card.len]);
  if (sort === 'free') return [...rows].sort((a, b) => COST_RANK[a.card.cost] - COST_RANK[b.card.cost]);
  return [...rows];
}
