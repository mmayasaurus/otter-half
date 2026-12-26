// The two of you: links between Callings, and the state and settlement of the Pair Knacks. Pure.
import { offerKnacks } from '@/kits/rpg-content';
import { rollInt, rollKey } from '@/kits/rpg-engine';
import type { CallingDef, CallingId, ContentIndex, Id, MarkId, MemberId } from '@/kits/rpg-engine';

export interface PairLink { mark: MarkId; setBy: 'x' | 'y' }
type Marks = Pick<CallingDef, 'applies' | 'cashes'>;
/** Marks x sets and y cashes, then the reverse. */
export function pairLinks(x: Marks, y: Marks): PairLink[] {
  return [
    ...x.applies.filter((m) => y.cashes.includes(m)).map((mark): PairLink => ({ mark, setBy: 'x' })),
    ...y.applies.filter((m) => x.cashes.includes(m)).map((mark): PairLink => ({ mark, setBy: 'y' })),
  ];
}

/** The same three in the same order on both phones: whoever has the lower id is named first. */
export function offerFor(
  c: ContentIndex, one: { id: MemberId; calling: CallingId }, two: { id: MemberId; calling: CallingId }, tier: 1 | 2 | 3, seed: string,
): [Id, Id, Id] {
  const [lower, higher] = one.id < two.id ? [one, two] : [two, one];
  return offerKnacks(c, lower.calling, higher.calling, tier, seed);
}

export type KnackState = 'no-pair' | 'ahead' | 'queued' | 'open' | 'mine-sealed' | 'theirs-sealed' | 'reveal' | 'chosen';
export function knackState(o: {
  level: number; tier: 1 | 2 | 3; hasPair: boolean; filled: readonly Id[];
  seal: { status: 'draft' | 'mine-sealed' | 'theirs-sealed' | 'both' };
  /** This phone has already shown this reveal. */
  revealed?: boolean;
}): KnackState {
  const { tier, filled, seal } = o;
  if (filled[tier - 1] !== undefined) return seal.status === 'both' && o.revealed === false ? 'reveal' : 'chosen';
  if (!o.hasPair) return 'no-pair';
  if (o.level < 8 * tier) return 'ahead';
  if (filled.length < tier - 1) return 'queued';
  if (seal.status === 'both') return 'reveal';
  return seal.status === 'draft' ? 'open' : seal.status;
}

export interface Settled { winner: Id; how: 'in-sync' | 'sway' | 'coin'; swayTo?: MemberId }
/** `a` is the pick of seat a. Both phones work this out from the same documents and get the same answer. */
export function settleKnack(o: {
  a: Id; b: Id; seatA: MemberId; seatB: MemberId; sway: MemberId | null; seed: string; tier: 1 | 2 | 3;
}): Settled {
  const { a, b, seatA, seatB, sway } = o;
  if (a === b) return { winner: a, how: 'in-sync' };
  if (sway === seatA) return { winner: a, how: 'sway', swayTo: seatB };
  if (sway === seatB) return { winner: b, how: 'sway', swayTo: seatA };
  const coin = rollInt(o.seed, rollKey('knack', `t${o.tier}`, 0, 'pair', 'pick', 2), 2);
  return coin === 0 ? { winner: a, how: 'coin', swayTo: seatB } : { winner: b, how: 'coin', swayTo: seatA };
}
