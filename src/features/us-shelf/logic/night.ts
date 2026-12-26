// Tonight?: which round is open, which cards are dealt, and what the screen shows (spec 4.5). Pure.
import { rng } from '@/core/gamekit';
import { comparePos } from '@/kits/us-plan-kit';
import type { Item, Kind, MemberId, Mood, Night } from '../types';
import { effectiveState } from './items';

export const HANDFUL = 10;
export const WILDCARDS = 2;
export const PREV_MAX = 36;
export const SURPRISES = 3;
export const SETTLE_MS = 400;

export interface Evening { kind: Kind | 'any'; mood?: Mood | null; prev?: readonly string[] }

/** Is this something a round may deal at all: ours, and still wanted? */
export const onOffer = (item: Item, members: readonly MemberId[]): boolean => item.who === 'both' && effectiveState(item, members) === 'want';

/** Everything that fits the evening, keenest first, then in shelf order. */
export function fitting(items: readonly Item[], members: readonly MemberId[], evening: Evening): Item[] {
  const fits = items.filter((i) => onOffer(i, members) && (evening.kind === 'any' || i.kind === evening.kind) && (!evening.mood || i.moods?.[evening.mood]));
  const before = new Set(evening.prev ?? []);
  const fresh = fits.filter((i) => !before.has(i.id));
  const keen = (i: Item): number => members.filter((m) => i.keen?.[m] !== undefined).length;
  return [...(fresh.length < 2 ? fits : fresh)].sort((a, b) => keen(b) - keen(a) || comparePos(a, b));
}

/** The handful both phones swipe: the first ten and up to two wildcards from further back. */
export function dealPool(items: readonly Item[], members: readonly MemberId[], evening: Evening, nightId: string): string[] {
  const ids = fitting(items, members, evening).map((i) => i.id);
  const rest = rng(`${nightId}:wild`).shuffle(ids.slice(HANDFUL)).slice(0, WILDCARDS);
  return [...ids.slice(0, HANDFUL), ...rest];
}

/** My own dealing order, without what has since left the shelf. */
export function myOrder(night: Pick<Night, 'id' | 'pool'>, me: MemberId, items: readonly Item[], members: readonly MemberId[]): string[] {
  const here = new Set(items.filter((i) => onOffer(i, members)).map((i) => i.id));
  return rng(`${night.id}:${me}`).shuffle([...night.pool]).filter((id) => here.has(id));
}

export type Phase = 'setup' | 'swiping' | 'mine-in' | 'overlap' | 'no-overlap' | 'picked';

export function nightPhase(
  night: Pick<Night, 'pick'> | null,
  match: { matches: readonly string[]; queue: readonly string[]; bothDone?: boolean },
  ui: { thatllDo: boolean; settled: boolean },
): Phase {
  if (!night) return 'setup';
  if (night.pick) return 'picked';
  if (match.matches.length > 0 && (match.queue.length === 0 || ui.thatllDo)) return 'overlap';
  if (match.queue.length > 0) return 'swiping';
  if (match.bothDone && match.matches.length === 0 && ui.settled) return 'no-overlap';
  return 'mine-in';
}

/** "Surprise us": things both of you marked keen, those outside tonight's handful first. At most three. */
export function surpriseOrder(items: readonly Item[], members: readonly MemberId[], night: Pick<Night, 'id' | 'pool'>): string[] {
  const both = items.filter((i) => onOffer(i, members) && members.length > 1 && members.every((m) => i.keen?.[m] !== undefined));
  const order = rng(`${night.id}:keen`).shuffle(both.map((i) => i.id).sort());
  const dealt = new Set(night.pool);
  return [...order.filter((id) => !dealt.has(id)), ...order.filter((id) => dealt.has(id))].slice(0, SURPRISES);
}

/** The tide's pick among the overlaps, the same on both phones. */
export const tidePick = (nightId: string, matches: readonly string[]): string | undefined =>
  matches.length ? rng(`${nightId}:tide`).pick([...matches].sort()) : undefined;

export const nextPrev = (night: Pick<Night, 'prev' | 'pool'>): string[] => [...(night.prev ?? []), ...night.pool].slice(-PREV_MAX);
