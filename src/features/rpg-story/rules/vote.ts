// Votes, the Sway and the current (spec 4.6). Everything takes the two real partners' ids and their picks.
import { rollInt, rollKey } from '@/kits/rpg-engine';
import type { Option } from '@/kits/rpg-engine';
import type { CrossHow, CrossMark, Id, MemberId } from '../types';

export type Picks = Record<MemberId, Id>;
export type Pair = readonly [MemberId, MemberId];

/** 0: the pick of the first seat plays. 1: the second. */
export const currentToss = (seed: string, runId: string, round: number, ord: number): 0 | 1 =>
  rollInt(seed, rollKey('scene', runId, round, 'party', 'pick', ord), 2) as 0 | 1;

export function alike(one: Id, two: Id, options: readonly Pick<Option, 'id' | 'way'>[]): boolean {
  if (one === two) return true;
  const way = (id: Id): string | undefined => options.find((o) => o.id === id)?.way;
  return way(one) !== undefined && way(one) === way(two);
}

export interface VoteResult { how: CrossHow; plays: Id; swayTo?: MemberId }

/**
 * What two open shells mean. `null`: split with nobody holding the Sway, so the two of them choose between talking it
 * over and the current. `current` is that second answer.
 */
export function settleVotes(o: {
  pair: Pair; picks: Picks; options: readonly Pick<Option, 'id' | 'way'>[]; holder: MemberId | null; toss: 0 | 1; current?: boolean;
}): VoteResult | null {
  const [a, b] = o.pair;
  const [pickA, pickB] = [o.picks[a], o.picks[b]];
  if (pickA === undefined || pickB === undefined) return null;
  const winner = o.toss === 0 ? a : b;
  if (alike(pickA, pickB, o.options)) return { how: 'in-sync', plays: o.picks[winner]! };
  if (o.holder === a || o.holder === b) return { how: 'sway', plays: o.picks[o.holder]!, swayTo: o.holder === a ? b : a };
  if (!o.current) return null;
  return { how: 'coin', plays: o.picks[winner]!, swayTo: o.toss === 0 ? b : a };
}

/** I went on without my partner's vote. In a Together moment that leaves the Sway with my partner. */
export const settleAlone = (o: { mine: Id; partner: MemberId | null; together: boolean }): VoteResult =>
  (o.together && o.partner ? { how: 'alone', plays: o.mine, swayTo: o.partner } : { how: 'solo', plays: o.mine });

export const holderAfter = (holder: MemberId | null, r: VoteResult): MemberId | null => r.swayTo ?? holder;

export const crossMark = (picks: Picks, options: readonly Pick<Option, 'id' | 'label'>[], r: VoteResult): CrossMark => ({
  k: 'cross', picks, plays: r.plays, how: r.how,
  labels: Object.fromEntries([...new Set(Object.values(picks))].map((id) => [id, options.find((o) => o.id === id)?.label ?? id])),
  ...(r.swayTo ? { swayTo: r.swayTo } : {}),
});

/** Everybody who has to nod before the current decides: the real partners in the run right now, me included. */
export const nodsMissing = (inRun: readonly MemberId[], nods: readonly MemberId[] | undefined): MemberId[] =>
  inRun.filter((id) => !(nods ?? []).includes(id));

/** Whoever leads an alternating choice (4.6). */
export const nextLead = (pair: readonly MemberId[], last: MemberId | undefined, opener: MemberId): MemberId => {
  if (pair.length < 2) return pair[0] ?? opener;
  if (last === undefined || !pair.includes(last)) return pair.includes(opener) ? opener : pair[0]!;
  return pair.find((id) => id !== last)!;
};

/** The Sway as this page leaves it: a mark not settled in the campaign yet counts already. */
export function swayNow(campaignHolder: MemberId | null, marks: readonly { k: string; swayTo?: MemberId; swayDone?: boolean }[], pull?: { swayTo?: MemberId; swayDone?: boolean }): MemberId | null {
  const open = [...marks.filter((m) => m.k === 'cross'), ...(pull ? [pull] : [])].filter((m) => m.swayTo && !m.swayDone);
  return open.at(-1)?.swayTo ?? campaignHolder;
}
