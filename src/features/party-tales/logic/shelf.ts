// Which tales are open, which one to suggest, and who sits where (spec 4.7 to 4.9). Pure.
import { hash32 } from '@/kits/party-deck-kit';
import type { DealFilter, Mood } from '@/kits/party-deck-kit';
import type { PartySession } from '@/kits/party-play-kit';
import type { TaleCard } from '../content';
import { otherSeat } from './resolve';
import type { RunRecord, Seat, TaleConfig } from '../types';

export const MAX_OPEN = 3;

export type TaleSummary = { taleId: string; endingId: string } | { left: true };
export type TaleSession = PartySession<TaleConfig, number, TaleSummary>;
export type OpenStatus = 'last' | 'new' | 'vote' | 'carry' | 'asleep';

export interface OpenTale {
  session: TaleSession;
  taleId: string;
  status: OpenStatus;
}

export interface SessionLists {
  forMe: readonly PartySession[];
  mineWaiting: readonly PartySession[];
  toReveal: readonly PartySession[];
  resumable: readonly PartySession[];
}

export const wasLeft = (s: { summary?: unknown }): boolean =>
  typeof s.summary === 'object' && s.summary !== null && 'left' in s.summary;

const sealedCount = (s: PartySession): number => Object.values(s.sealed).reduce((n, steps) => n + steps.length, 0);

/** Of two open sessions of one tale, the one that is kept: more sealed steps, then the smaller id. */
export function canonicalSession<S extends PartySession>(sessions: readonly S[]): S | undefined {
  return [...sessions].sort((a, b) => sealedCount(b) - sealedCount(a) || (a.id < b.id ? -1 : 1))[0];
}

const ORDER: OpenStatus[] = ['last', 'new', 'vote', 'carry', 'asleep'];

/** Every open tale in the lobby's order, plus the doubles that are to be withdrawn. `readable` leaves out resting tales. */
export function openTales(lists: SessionLists, readable: ReadonlySet<string>): { open: OpenTale[]; doubles: TaleSession[] } {
  const has = (list: readonly PartySession[], id: string): boolean => list.some((s) => s.id === id);
  const all = new Map([...lists.toReveal, ...lists.forMe, ...lists.resumable, ...lists.mineWaiting].map((s) => [s.id, s as TaleSession]));
  const seen = [...all.values()].filter((s) => !wasLeft(s) && s.status !== 'archived');

  const doubles: TaleSession[] = [];
  const kept = seen.filter((s) => {
    if (s.status !== 'collecting') return true;
    const same = seen.filter((o) => o.status === 'collecting' && o.config.taleId === s.config.taleId);
    if (canonicalSession(same)?.id === s.id) return true;
    doubles.push(s);
    return false;
  });

  const statusOf = (s: TaleSession): OpenStatus => {
    if (has(lists.toReveal, s.id)) return s.status === 'finished' ? 'last' : 'new';
    if (has(lists.forMe, s.id)) return 'vote';
    return has(lists.mineWaiting, s.id) ? 'asleep' : 'carry';
  };
  const open = kept.filter((s) => readable.has(s.config.taleId)).map((s) => ({ session: s, taleId: s.config.taleId, status: statusOf(s) }));
  open.sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || a.session.updatedAt - b.session.updatedAt || (a.session.id < b.session.id ? -1 : 1));
  return { open, doubles };
}

/** Only sessions that still collect take a place: at most three for the two of you. */
export const placesTaken = (open: readonly OpenTale[]): number => open.filter((o) => o.session.status === 'collecting').length;

export const newestFirst = <R extends { at: number; id: string }>(runs: readonly R[]): R[] =>
  [...runs].sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1));

export interface SuggestContext {
  runs: readonly RunRecord[];
  mood?: Mood;
  hearts: ReadonlySet<string>;
  day: string;
}

export function suggestOrder(cards: readonly TaleCard[], ctx: SuggestContext): TaleCard[] {
  const facts = new Map(cards.map((card) => {
    const runs = ctx.runs.filter((r) => r.taleId === card.id);
    return [card.id, {
      fresh: runs.length ? 1 : 0,
      mood: ctx.mood && card.mood?.includes(ctx.mood) ? 0 : 1,
      heart: ctx.hearts.has(card.id) ? 0 : 1,
      left: -(card.endings - new Set(runs.map((r) => r.endingId)).size),
      last: Math.max(0, ...runs.map((r) => r.at)),
      hash: hash32(ctx.day + card.id),
    }] as const;
  }));
  type Facts = { fresh: number; mood: number; heart: number; left: number; last: number; hash: number };
  const f = (c: TaleCard): Facts => facts.get(c.id) as Facts;
  return [...cards].sort((a, b) => {
    const [p, q] = [f(a), f(b)];
    return p.fresh - q.fresh || p.mood - q.mood || p.heart - q.heart || p.left - q.left || p.last - q.last || p.hash - q.hash;
  });
}

/** The first tale in the order that is not open and passes the filter. Depth is never relaxed; mood and minutes are. */
export function suggestTale(
  ordered: readonly TaleCard[], openIds: ReadonlySet<string>, filter?: DealFilter,
): TaleCard | null {
  const deepEnough = ordered.filter((c) => !openIds.has(c.id)
    && (!filter?.depth || (c.depth >= filter.depth[0] && c.depth <= filter.depth[1])));
  const fits = deepEnough.find((c) =>
    (!filter?.moods?.length || filter.moods.some((m) => c.mood?.includes(m)))
    && (!filter?.minutesMax || (c.minutes ?? 3) <= filter.minutesMax));
  return fits ?? deepEnough[0] ?? null;
}

const byBoth = (run: RunRecord, me: string, partner: string): boolean =>
  (run.a === me && run.b === partner) || (run.a === partner && run.b === me);

/** The seat I did not have last time, so that each of us gets the other half. The first time it is left to the seed. */
export function startSeat(runs: readonly RunRecord[], taleId: string, me: string, partner: string, seed: string): Seat {
  const last = newestFirst(runs.filter((r) => r.taleId === taleId && byBoth(r, me, partner)))[0];
  if (last) return last.a === me ? 'b' : 'a';
  return hash32(seed) % 2 === 0 ? 'a' : 'b';
}

/** The tide carries on from the last tale the two of you finished. */
export function startTide(runs: readonly RunRecord[], me: string, partner: string, mySeat: Seat): Seat {
  const last = newestFirst(runs.filter((r) => byBoth(r, me, partner)))[0];
  if (!last) return 'a';
  return last.tideNext === me ? mySeat : otherSeat(mySeat);
}

/** Whether this run was the first to find its ending. */
export function foundFirst(runs: readonly RunRecord[], run: RunRecord): boolean {
  const same = runs.filter((r) => r.taleId === run.taleId && r.endingId === run.endingId && r.id !== run.id);
  return same.every((r) => run.at < r.at || (run.at === r.at && run.id < r.id));
}

export const pagesRead = (runs: readonly { taleId: string; path: string[] }[], taleId: string): Set<string> =>
  new Set(runs.filter((r) => r.taleId === taleId).flatMap((r) => r.path));

export const endingsFound = (runs: readonly { taleId: string; endingId: string }[], taleId: string): Set<string> =>
  new Set(runs.filter((r) => r.taleId === taleId).map((r) => r.endingId));

export const endingKey = (taleId: string, endingId: string): string => `${taleId}.${endingId}`;

export function parseEndingKey(key: string): { taleId: string; endingId: string } | null {
  const dot = key.indexOf('.');
  return dot > 0 && dot < key.length - 1 ? { taleId: key.slice(0, dot), endingId: key.slice(dot + 1) } : null;
}
