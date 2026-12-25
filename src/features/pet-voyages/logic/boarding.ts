// Who may board what, for how much, and where it is written (spec 4.2, 4.3). Pure.
import type { OtterStage } from '@/kits/pet-otter-kit';
import type {
  Berth, CrewSeat, DockDoc, MemberId, ServerTime, VoyageDoc, VoyageId, VoyageLength,
} from '../types';
import { LENGTHS, LENGTHS_BY_STAGE, LENGTH_ORDER, VOYAGE } from './config';

export type BoardChoice =
  | { kind: 'launch'; destinationId: string; length: VoyageLength; packed?: string }
  | { kind: 'hop'; voyageId: VoyageId; packed?: string }
  | { kind: 'ride'; voyageId: VoyageId };

export type BoardPlan =
  | { kind: 'blocked'; why: 'away' | 'gone' }
  | { kind: 'new'; berth: Omit<Berth, 'voyageId'>; seat: CrewSeat }
  | { kind: 'join'; berth: Berth; seat: CrewSeat };

export const VOYAGES_PREFIX = 'pet-voyages.voyages.';

/** 'YYYY-MM' of an instant in UTC, the same on both phones. */
export function utcMonth(at: ServerTime): string {
  return new Date(at).toISOString().slice(0, 7);
}
export function monthColl(month: string): string {
  return VOYAGES_PREFIX + month;
}
export function voyageColl(id: VoyageId): string {
  return monthColl(id.slice(0, 7));
}
export function isVoyageId(id: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])\.[A-Za-z0-9_-]+$/.test(id);
}
export function makeVoyageId(at: ServerTime, unique: string): VoyageId {
  return `${utcMonth(at)}.${unique}`;
}
export function prevMonth(month: string, back = 1): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 - back, 1)).toISOString().slice(0, 7);
}

const ID_MAX = 80;
/** '<voyageId>.<memberId>', with the member id cut to 16 characters when the whole would be too long. */
export function replyId(voyageId: VoyageId, memberId: MemberId): string {
  const full = `${voyageId}.${memberId}`;
  return full.length <= ID_MAX ? full : `${voyageId}.${memberId.slice(0, 16)}`;
}

export function berthOf(dock: DockDoc | null | undefined, id: MemberId | undefined, at: ServerTime): Berth | null {
  const b = id ? dock?.berths?.[id] : null;
  return b && at < b.returnsAt ? b : null;
}

/** The lengths of a place that this stage may launch, shortest first. */
export function allowedLengths(lengths: readonly VoyageLength[], stage: OtterStage): VoyageLength[] {
  const mine = LENGTHS_BY_STAGE[stage] ?? LENGTHS_BY_STAGE.fluff;
  return LENGTH_ORDER.filter((l) => lengths.includes(l) && mine.includes(l));
}

/** The longest length that is allowed and affordable, else the shortest allowed one. */
export function defaultLength(allowed: readonly VoyageLength[], warmth: number): VoyageLength {
  return [...allowed].reverse().find((l) => LENGTHS[l].cost <= warmth) ?? allowed[0] ?? 'paddle';
}

/** The longest trip this much Warmth pays for. */
export function bestAffordable(warmth: number, allowed: readonly VoyageLength[] = LENGTH_ORDER): VoyageLength | null {
  return [...LENGTH_ORDER].reverse().find((l) => allowed.includes(l) && LENGTHS[l].cost <= warmth) ?? null;
}

/** `speed` is 1 everywhere except in fast mode, which needs a dev build. */
export function returnsAtFor(length: VoyageLength, departedAt: ServerTime, speed = 1): ServerTime {
  return Math.round(departedAt + (LENGTHS[length].minutes * 60_000) / speed);
}

function seat(how: CrewSeat['how'], at: ServerTime, cost: number, packed: string | undefined): CrewSeat {
  const s: CrewSeat = { role: how === 'ride' ? 'riding' : 'paddling', how, joinedAt: at, cost, care: 0 };
  if (packed !== undefined && how !== 'ride') s.packed = packed;
  return s;
}

const boardable = (v: VoyageDoc | undefined, me: MemberId, at: ServerTime): v is VoyageDoc =>
  v !== undefined && !v.story && at < v.returnsAt && !v.crew?.[me];

const berthFor = (id: VoyageId, v: VoyageDoc): Berth => ({
  voyageId: id, destinationId: v.destinationId, length: v.length, departedAt: v.departedAt, returnsAt: v.returnsAt,
});

/**
 * What a tap on Send off, Hop aboard or Ride along comes down to. `voyage` is the document the choice points at:
 * the named voyage for a hop or a ride, the partner's current one for a launch.
 */
export function planBoarding(
  dock: DockDoc | null | undefined, voyage: VoyageDoc | undefined, me: MemberId, partner: MemberId | null,
  choice: BoardChoice, at: ServerTime, speed = 1,
): BoardPlan {
  if (berthOf(dock, me, at)) return { kind: 'blocked', why: 'away' };

  if (choice.kind !== 'launch') {
    if (!boardable(voyage, me, at)) return { kind: 'blocked', why: 'gone' };
    const cost = choice.kind === 'hop' ? LENGTHS[voyage.length].cost : 0;
    return {
      kind: 'join', berth: berthFor(choice.voyageId, voyage),
      seat: seat(choice.kind, at, cost, choice.kind === 'hop' ? choice.packed : undefined),
    };
  }

  const cost = LENGTHS[choice.length].cost;
  const theirs = berthOf(dock, partner ?? undefined, at);
  if (theirs && theirs.destinationId === choice.destinationId && theirs.length === choice.length
    && at - theirs.departedAt <= VOYAGE.mergeWindowMs && boardable(voyage, me, at)) {
    return { kind: 'join', berth: berthFor(theirs.voyageId, voyage), seat: seat('merge', at, cost, choice.packed) };
  }
  return {
    kind: 'new',
    berth: {
      destinationId: choice.destinationId, length: choice.length, departedAt: at,
      returnsAt: returnsAtFor(choice.length, at, speed),
    },
    seat: seat('launch', at, cost, choice.packed),
  };
}

/**
 * Is it worth offering an earlier month? Not once the two oldest loaded months are empty and lie before the Raft
 * itself (`months` runs from new to old).
 */
export function monthsLeft(months: readonly string[], countOf: Readonly<Record<string, number>>, raftSince: number | undefined): boolean {
  const oldest = months.slice(-2);
  const empty = oldest.every((m) => !countOf[m]);
  const before = oldest.every((m) => raftSince !== undefined && m < utcMonth(raftSince));
  return !(empty && before) && (raftSince === undefined || (months[months.length - 1] ?? '') > prevMonth(utcMonth(raftSince), 2));
}
