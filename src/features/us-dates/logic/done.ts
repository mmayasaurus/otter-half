// Stamps, firsts, rewards due, the Passport and the hub's Now cards (spec 4.9 to 4.12). Pure.
import { CATEGORIES, type Category, type DoneDoc, type LocalDay, type MemberId, type PlanDoc, type Row, type ScoutDoc } from '../types';
import { daysBetween } from './dates';
import type { CurrentDraw } from './jar';
import { ideaState, planIdFor, type PileCtx } from './pile';

export const BACKDATED_DAYS = 30;
const REWARD_WINDOW_MS = 14 * 86_400_000;
const CREDITED_KEPT = 100;

export const doneState = (doc: Pick<DoneDoc, 'marks'>): 'one' | 'both' => (Object.keys(doc.marks ?? {}).length >= 2 ? 'both' : 'one');
/** A card can be a first once: only its first round counts. */
export const isFirst = (doc: Pick<DoneDoc, 'firstBy' | 'round'>): boolean => doc.round === 1 && Object.keys(doc.firstBy ?? {}).length > 0;
export const isOffFeed = (doc: Pick<DoneDoc, 'offFeedBy'>, plan?: Pick<PlanDoc, 'offFeed'>): boolean =>
  plan?.offFeed === true || Object.keys(doc.offFeedBy ?? {}).length > 0;
export const backdated = (day: LocalDay, today: LocalDay): boolean => daysBetween(day, today) > BACKDATED_DAYS;

const lastMark = (doc: Pick<DoneDoc, 'marks'>): number => Math.max(0, ...Object.values(doc.marks ?? {}));

/** Stamps with both paw prints that this phone has not celebrated yet. */
export function rewardsDue(done: ReadonlyMap<string, DoneDoc>, credited: Readonly<Record<string, number>>, now: number): Row<DoneDoc>[] {
  return [...done]
    .filter(([id, d]) => !d.removedAt && doneState(d) === 'both' && now - lastMark(d) < REWARD_WINDOW_MS && !(id in credited))
    .map(([id, d]) => ({ ...d, id }));
}

/** The credited setting with some more ids in it, cut to the newest hundred. A merge patch: null forgets. */
export function creditedWith(credited: Readonly<Record<string, number>>, ids: readonly string[], now: number): Record<string, number> {
  const all: Record<string, number> = { ...credited };
  for (const id of ids) all[id] = now;
  return Object.fromEntries(Object.entries(all).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, CREDITED_KEPT));
}

// ------------------------------------------------------------------------------------------------- Passport

export interface Passport {
  stamps: Row<DoneDoc>[];
  firsts: number;
  /** how many stamps of each kind; only kinds that have one */
  counts: Partial<Record<Category, number>>;
  kinds: number;
}

/** Every stamp, newest day first. */
export function passport(done: ReadonlyMap<string, DoneDoc>): Passport {
  const stamps = [...done]
    .filter(([, d]) => !d.removedAt)
    .map(([id, d]) => ({ ...d, id }))
    .sort((a, b) => (a.day > b.day ? -1 : a.day < b.day ? 1 : lastMark(b) - lastMark(a) || (a.id < b.id ? -1 : 1)));
  const counts: Partial<Record<Category, number>> = {};
  for (const s of stamps) counts[s.cat] = (counts[s.cat] ?? 0) + 1;
  return { stamps, firsts: stamps.filter(isFirst).length, counts, kinds: CATEGORIES.filter((c) => counts[c]).length };
}

export type StampFilter = 'all' | 'firsts' | Category;
export const filterStamps = (stamps: readonly Row<DoneDoc>[], filter: StampFilter): Row<DoneDoc>[] =>
  stamps.filter((s) => filter === 'all' || (filter === 'firsts' ? isFirst(s) : s.cat === filter));

// ------------------------------------------------------------------------------------------------- Now cards

export type NowCard =
  | { kind: 'picked'; key: string; cardId: string }
  | { kind: 'no-overlap'; key: string }
  | { kind: 'order'; key: string }
  | { kind: 'paw'; key: string; planId: string; title: string }
  | { kind: 'happened'; key: string; cardId: string; title: string }
  | { kind: 'tonight'; key: string; cardId: string; title: string }
  | { kind: 'scout'; key: string; scoutId: string; count: number };

export interface HubCtx {
  pile: PileCtx;
  today: LocalDay;
  me: MemberId;
  /** undefined while nobody else is on the Raft */
  partner?: MemberId;
  current: CurrentDraw | null;
  scouts: readonly Row<ScoutDoc>[];
  /** my undecided card ids */
  queue: readonly string[];
}

/** Shortlists my partner floated that still hold a card I have not decided on, newest first. */
export function openScouts(scouts: readonly Row<ScoutDoc>[], me: MemberId, queue: readonly string[]): (Row<ScoutDoc> & { open: string[] })[] {
  const waiting = new Set(queue);
  return scouts
    .filter((s) => s.by !== me)
    .map((s) => ({ ...s, open: s.ids.filter((id) => waiting.has(id)) }))
    .filter((s) => s.open.length > 0)
    .sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1));
}

/** Everything worth a card on the hub, most pressing first. The hub shows two and folds the rest. */
export function hubCards(ctx: HubCtx): NowCard[] {
  const { pile, today, me, partner, current } = ctx;
  const out: NowCard[] = [];
  if (current?.phase.phase === 'picked') {
    const { cardId } = current.phase;
    // Settled means: it is pencilled in, or somebody planned or stamped it after the jar spoke.
    const settled = [...pile.plans].some(([id, p]) => p.cardId === cardId && !p.cancelledAt
      && ((id === planIdFor(cardId, pile.done) && p.day !== undefined && p.day >= today) || p.at >= current.draw.at));
    if (!settled) out.push({ kind: 'picked', key: `picked:${current.draw.id}`, cardId });
  } else if (current?.phase.phase === 'no-overlap') {
    out.push({ kind: 'no-overlap', key: `none:${current.draw.id}` });
  } else if (current?.phase.phase === 'ordering' && !current.phase.mineSealed) {
    out.push({ kind: 'order', key: `order:${current.draw.id}` });
  }

  const paws = partner === undefined ? [] : [...pile.done]
    .filter(([, d]) => !d.removedAt && d.marks?.[partner] !== undefined && d.marks[me] === undefined)
    .sort((a, b) => lastMark(b[1]) - lastMark(a[1]) || (a[0] < b[0] ? -1 : 1));
  for (const [planId, d] of paws) out.push({ kind: 'paw', key: `paw:${planId}`, planId, title: d.title });

  const plans = [...pile.plans]
    .filter(([id, p]) => id === planIdFor(p.cardId, pile.done))
    .sort((a, b) => b[1].at - a[1].at || (a[0] < b[0] ? -1 : 1));
  for (const [id, p] of plans) {
    if (ideaState(p.cardId, pile, today) === 'did-it-happen') out.push({ kind: 'happened', key: `happened:${id}`, cardId: p.cardId, title: p.title });
  }
  for (const [id, p] of plans) {
    if (p.day === today && ideaState(p.cardId, pile, today) === 'pencilled') out.push({ kind: 'tonight', key: `tonight:${id}`, cardId: p.cardId, title: p.title });
  }
  for (const s of openScouts(ctx.scouts, me, ctx.queue)) out.push({ kind: 'scout', key: `scout:${s.id}`, scoutId: s.id, count: s.ids.length });
  return out;
}
