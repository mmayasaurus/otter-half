// Half a Splice held out by one, taken by the other.
import { previewAction } from '@/kits/rpg-engine';
import type { ActionOption, BattleEvent, BattleState, CallingId, ContentIndex, Id } from '@/kits/rpg-engine';
import { spliceName } from '@/kits/rpg-content';
import type { Draft, Seat, SignalsDoc, Slot, SlotIndex } from './types';
import { otherSeat } from './types';
import { canAct, callingOf } from './units';

export const spliceId = (opener: CallingId, finisher: CallingId): Id => `${opener}-${finisher}`;
export type Half = 'open' | 'finish';
export const otherHalf = (h: Half): Half => (h === 'open' ? 'finish' : 'open');

/** The Tether a Splice costs this pair right now, by the engine's own arithmetic. */
export function spliceCost(s: BattleState, me: Seat, c: ContentIndex): number {
  const open = previewAction({ ...s, tether: 5 }, me, { use: 'splice', splice: 'open', targets: [] }, c);
  return open.tetherDelta < 0 ? -open.tetherDelta : 3;
}

export interface SpliceVersion { half: Half; id: Id; name: string; option: ActionOption | undefined; ready: boolean }
/** Both ways this pair can do it, seen from me; empty when the line is too slack or somebody sits. */
export function spliceVersions(s: BattleState, me: Seat, options: readonly ActionOption[], c: ContentIndex): SpliceVersion[] {
  const mine = callingOf(s, me);
  const theirs = callingOf(s, otherSeat(me));
  if (!mine || !theirs || !canAct(s) || s.tether < spliceCost(s, me, c)) return [];
  return (['open', 'finish'] as const).map((half) => {
    const [opener, finisher] = half === 'open' ? [mine, theirs] : [theirs, mine];
    const option = options.find((o) => o.use === 'splice' && o.splice === half);
    return { half, id: spliceId(opener, finisher), name: spliceName(c, opener, finisher), option, ready: Boolean(option && !option.disabled) };
  });
}

/** The one thing a sealed plan discloses: which half, in which round. */
export function offerOf(draft: Pick<Draft, 'slots'>, round: number): SignalsDoc['splice'] {
  const i = draft.slots.findIndex((s) => s.use === 'splice' && s.splice);
  return i < 0 ? undefined : { round: round + i, half: draft.slots[i]!.splice! };
}

export interface Offer { round: number; slot: SlotIndex; theirs: Half; mine: Half }
/** A partner's document counts only while their plan is sealed and it is about this very exchange. */
export function partnerOffer(doc: SignalsDoc | undefined, round: number, theirsLocked: boolean, maxActions: 1 | 3): Offer | null {
  if (!theirsLocked || !doc?.splice || doc.epoch !== round) return null;
  const slot = doc.splice.round - round;
  if (slot < 0 || slot >= maxActions) return null;
  return { round: doc.splice.round, slot: slot as SlotIndex, theirs: doc.splice.half, mine: otherHalf(doc.splice.half) };
}
export const answered = (offer: Offer, slots: readonly Slot[]): boolean =>
  slots[offer.slot]?.use === 'splice' && slots[offer.slot]?.splice === offer.mine;

/** Why a Splice did not come off, told where the (second) half that missed is played. */
export function missedAt(events: readonly BattleEvent[], i: number): 'same' | 'lone' | null {
  const missed = (e: BattleEvent | undefined): boolean => e?.t === 'act' && e.was === 'splice';
  if (!missed(events[i])) return null;
  let j = i - 1;
  while (j >= 0 && events[j]!.t !== 'round') {
    if (missed(events[j])) return 'same';
    j -= 1;
  }
  for (j = i + 1; j < events.length && events[j]!.t !== 'round'; j++) if (missed(events[j])) return null;
  return 'lone';
}
