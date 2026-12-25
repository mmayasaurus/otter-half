// The shared totals (spec 5.3, 7.4): counted once per session, whichever phone gets there first. Pure.
import type { BatchOp } from '@/core/sdk';
import type { MemberId } from '@/kits/party-play-kit';
import { COUNTED, TALLIES, TALLIES_ID } from '../config';
import { pickedByBoth } from './score';
import type { DilemmaSummary, SplitSummary, Tallies } from './types';

export const NO_TALLIES: Tallies = {
  sessions: 0, cards: 0, twins: 0, called: 0, discoveries: 0, storms: 0, stormPairs: 0, stormSynced: 0, bestSync: 0,
};

export function tallyOps(s: DilemmaSummary | SplitSummary, sessionId: string, me: MemberId, at: number, bestSync: number): BatchOp[] {
  const inc = (field: keyof Tallies, by: number): BatchOp => ({ op: 'inc', coll: TALLIES, id: TALLIES_ID, field, by });
  const guard: BatchOp = { op: 'set', coll: COUNTED, id: sessionId, data: { at, by: me }, opts: { ifRev: 0 } };
  if (s.kind === 'split') {
    return [
      guard, inc('storms', 1), inc('stormPairs', pickedByBoth(s)), inc('stormSynced', s.same),
      { op: 'merge', coll: TALLIES, id: TALLIES_ID, patch: { bestSync: Math.max(bestSync, s.same) } },
    ];
  }
  return [
    guard, inc('sessions', 1), inc('cards', s.answered), inc('twins', s.twins),
    inc('called', s.insight[0] + s.insight[1]), inc('discoveries', s.discoveries),
  ];
}

const many = (n: number, one: string, more: string): string => `${n} ${n === 1 ? one : more}`;

export function totalLines(t: Tallies): string[] {
  const out: string[] = [];
  if (t.sessions > 0) {
    out.push([many(t.cards, 'dilemma', 'dilemmas'), many(t.twins, 'Twin Tide', 'Twin Tides'), `${t.called} called`,
      many(t.discoveries, 'discovery', 'discoveries')].join(' · '));
  }
  if (t.storms > 0) {
    out.push([many(t.storms, 'storm', 'storms'), `in sync on ${t.stormSynced} of ${t.stormPairs} swipes`, `best ${t.bestSync} of 20`].join(' · '));
  }
  return out;
}

/** The one line for the shared feed, or undefined: most sessions are nobody's news (play-kit posts the very first play). */
export function feedText(s: DilemmaSummary | SplitSummary, bestSync: number): string | undefined {
  if (s.kind === 'split') return isBest(s, bestSync) ? `set a new best in Split Second: in sync on ${s.same} of ${s.x.length}` : undefined;
  return s.answered >= 7 && s.twins === s.answered ? `matched on all ${s.answered} in Rather Otter. A full Twin Tide` : undefined;
}

export function isBest(s: SplitSummary, bestSync: number): boolean { return s.same >= 15 && s.same > bestSync; }
