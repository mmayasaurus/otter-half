// Who gets thanked for which pick, and what may be thrown away (spec 4.12).
import {
  CREDIT_WINDOW_MS, PAID_PER_DAY, PUT_AWAY_DAYS, type LocalDay, type MemberId, type Pick, type SavedSet, type SlipDoc,
} from '../types';

export const slipId = (pickId: string, me: MemberId): string => `${pickId}.${me}`;
export const draftSlipId = (me: MemberId): string => `draft.${me}`;

/** My uncredited picks, oldest first: the first three of a day pay, the rest only count. */
export function planCredits(
  picks: readonly Pick[], slips: ReadonlyMap<string, SlipDoc>, me: MemberId, today: LocalDay, now: number,
): { pick: Pick; paid: boolean }[] {
  let paidToday = [...slips.values()].filter((s) => s.creditDay === today && s.paid === true).length;
  return picks
    .filter((p) => p.status === 'decided' && p.result && !p.redoOf && now - p.result.at <= CREDIT_WINDOW_MS && !slips.get(slipId(p.id, me))?.creditDay)
    .sort((a, b) => a.result!.at - b.result!.at || (a.id < b.id ? -1 : 1))
    .map((pick) => {
      const paid = paidToday < PAID_PER_DAY;
      if (paid) paidToday += 1;
      return { pick, paid };
    });
}

const old = (at: number | undefined, now: number): boolean => at !== undefined && now - at > PUT_AWAY_DAYS * 86_400_000;
/** What has lain in the drawer for more than thirty days, and my slips whose pick is gone. */
export function planTidy(
  picks: readonly Pick[], sets: readonly SavedSet[], slipIds: readonly string[], me: MemberId, now: number,
): { picks: string[]; sets: string[]; slips: string[] } {
  const gone = picks.filter((p) => (p.status === 'shelved' && old(p.shelvedAt, now)) || old(p.deletedAt, now)).map((p) => p.id);
  const kept = new Set(picks.map((p) => p.id).filter((id) => !gone.includes(id)));
  return {
    picks: gone,
    sets: sets.filter((s) => old(s.deletedAt, now)).map((s) => s.id),
    slips: slipIds.filter((id) => id !== draftSlipId(me) && id.endsWith(`.${me}`) && !kept.has(id.slice(0, -me.length - 1))),
  };
}
